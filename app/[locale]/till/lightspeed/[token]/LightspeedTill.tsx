'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { QRCode } from '@/components/QRCode';
import { API_URL } from '@/lib/config';
import { askSaleId, saleAmount, send, storeOrigin } from '@/lib/lightspeed';
import { arrived, openInvoice, tillApi, TillError, type TillInvoice } from '@/lib/till';
import { money } from '../../../pos/money';
import '../../../dashboard/dashboard.css';
import '../../../pos/pos.css';

type Problem = 'link' | 'removed' | 'refund' | 'failed' | 'noSale';

const zec = (zatoshis: number) => (zatoshis / 1e8).toFixed(8);

/** Payments this device already gave to Lightspeed. Frames may be denied storage, so this only guides staff. */
const given = {
  has: (id: string) => { try { return localStorage.getItem(`till-given:${id}`) !== null; } catch { return false; } },
  add: (id: string) => { try { localStorage.setItem(`till-given:${id}`, '1'); } catch { /* not remembered */ } },
};

export function LightspeedTill({ token, origin: rawOrigin, amount: rawAmount }: { token: string; origin?: string; amount?: string }) {
  const t = useTranslations('pos.till');
  const q = useTranslations('pos.qr');
  const origin = storeOrigin(rawOrigin);
  const amount = saleAmount(rawAmount);
  const api = useMemo(() => tillApi(token), [token]);

  const [invoice, setInvoice] = useState<TillInvoice | null>(null);
  const [problem, setProblem] = useState<Problem | null>(
    !origin || amount === null ? 'link' : amount <= 0 ? 'refund' : null,
  );
  /** The invoice was already paid when this window opened, so staff decide what it is for. */
  const [earlier, setEarlier] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);
  const [now, setNow] = useState(0);
  /** The code was past its deadline the moment it was made, so this device's clock is wrong. */
  const [clockWrong, setClockWrong] = useState(false);
  const sale = useRef<{ amount: number; reference: string; key: string } | null>(null);
  const attempt = useRef(0);
  /** Set once the sale is accepted or left. Nothing more is told to Lightspeed about it. */
  const over = useRef(false);

  // Answers can arrive out of order. Only one asked for later than the one on screen may replace it.
  const asked = useRef(0);
  const shown = useRef(0);
  const latest = useCallback(async (request: Promise<TillInvoice>) => {
    const n = ++asked.current;
    const next = await request;
    if (n > shown.current) {
      shown.current = n;
      setInvoice(next);
    }
    return next;
  }, []);

  const open = useCallback(async (from: number) => {
    if (!origin || amount === null || amount <= 0) return;
    setBusy(true);
    setProblem(null);
    setCancelFailed(false);
    try {
      if (!sale.current) {
        const id = await askSaleId(origin);
        // Without it, a payment could not be found again after the window closes.
        if (!id) {
          setProblem('noSale');
          setBusy(false);
          return;
        }
        sale.current ??= { amount, reference: id, key: id };
      }
      const opened = await openInvoice(api, sale.current, from);
      attempt.current = opened.attempt;
      setEarlier(!opened.isNew && opened.invoice.status === 'confirmed');
      setClockWrong(opened.isNew && Date.parse(opened.invoice.expires_at) <= Date.now());
      await latest(Promise.resolve(opened.invoice));
    } catch (e) {
      setProblem(e instanceof TillError && e.status === 401 ? 'removed' : 'failed');
    }
    setBusy(false);
  }, [api, amount, origin, latest]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current || !origin) return;
    started.current = true;
    // Closing the window mid-payment would leave the sale and the payment apart.
    send(origin, { step: 'SETUP', setup: { enable_close: false } });
    void open(0);
  }, [origin, open]);

  const id = invoice?.invoice_id;
  const settled = !!invoice && ['confirmed', 'refunded'].includes(invoice.status);

  // The stream says when something changed; the register's own copy says what. An expired
  // code is still watched, as the customer may have sent the payment at the last moment.
  useEffect(() => {
    if (!id || settled) return;
    let live = true;
    const refresh = () => latest(api.get(id)).catch(e => {
      if (live && e instanceof TillError && e.status === 401) setProblem('removed');
    });
    const events = new EventSource(`${API_URL}/api/invoices/${id}/stream`);
    events.addEventListener('status', refresh);
    const poll = setInterval(refresh, 10_000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      events.close();
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [api, id, settled, latest]);

  const accept = useCallback((paid: TillInvoice) => {
    if (!origin || over.current) return;
    over.current = true;
    given.add(paid.invoice_id);
    send(origin, {
      step: 'ACCEPT',
      transaction_id: paid.invoice_id,
      receipt_html_extra: `<div>Zcash: ${zec(paid.received_zatoshis)} ZEC<br>CipherPay ${paid.memo_code.replace(/[^\w-]/g, '')}</div>`,
    });
    // Lightspeed closes the window. If it does not, staff must be able to.
    setTimeout(() => send(origin, { step: 'SETUP', setup: { enable_close: true } }), 5000);
  }, [origin]);

  const paid = invoice?.status === 'confirmed' && !earlier;
  useEffect(() => {
    if (paid && invoice) accept(invoice);
  }, [paid, invoice, accept]);

  const leave = () => {
    over.current = true;
    if (origin) send(origin, { step: 'DECLINE' });
  };

  const cancel = async () => {
    if (!invoice) return leave();
    setBusy(true);
    setCancelFailed(false);
    try {
      const next = await latest(api.cancel(invoice.invoice_id));
      // Anything else means a payment got there first: stay and show it.
      if (next.status === 'expired') leave();
    } catch {
      setCancelFailed(true);
    }
    setBusy(false);
  };

  /** Past its deadline an invoice is still open until the scanner has caught up, so close it first. */
  const newCode = async () => {
    if (!invoice) return;
    setBusy(true);
    setCancelFailed(false);
    try {
      const last = invoice.status === 'expired' ? invoice : await latest(api.cancel(invoice.invoice_id));
      if (last.status === 'expired') return void await open(attempt.current + 1);
    } catch {
      setCancelFailed(true);
    }
    setBusy(false);
  };

  const Back = ({ label }: { label: string }) => (
    <button className="btn btn-cancel pos-big" disabled={busy} onClick={leave}>{label}</button>
  );

  let body;
  if (problem) {
    body = (
      <>
        <p className="pos-notice" role="alert">{t(problem)}</p>
        {(problem === 'failed' || problem === 'noSale') && <button className="btn-primary pos-big" disabled={busy} onClick={() => void open(attempt.current)}>{t('retry')}</button>}
        {origin && <Back label={q('back')} />}
      </>
    );
  } else if (!invoice) {
    body = <div className="pos-state" role="status"><span className="pos-spinner" aria-hidden="true" /><p className="muted">{t('starting')}</p></div>;
  } else {
    const { status } = invoice;
    const partial = arrived(invoice) > 0 && (status === 'underpaid' || status === 'expired');
    const due = zec(Math.max(0, invoice.price_zatoshis - (status === 'underpaid' ? invoice.received_zatoshis : 0)));
    const left = now && !clockWrong ? Math.max(0, Math.floor((Date.parse(invoice.expires_at) - now) / 1000)) : null;
    const expired = status === 'expired' || (left === 0 && status !== 'detected' && status !== 'confirmed');
    body = (
      <>
        <div>
          <div className="pos-amount">{money(invoice.amount, invoice.currency)}</div>
          <div className="mono muted">{'\u2066'}{due} ZEC{'\u2069'}</div>
        </div>
        {status === 'confirmed' ? (
          <div className="pos-state" role="status">
            <h1>{t(earlier ? 'earlier' : 'paid')}</h1>
            <p className="muted">{t(earlier ? 'earlierHint' : 'paidHint')}</p>
          </div>
        ) : status === 'detected' ? (
          <div className="pos-state" role="status">
            <span className="pos-spinner" aria-hidden="true" />
            <h1>{q('detected')}</h1>
            <p className="muted">{t('detectedHint')}</p>
          </div>
        ) : expired ? (
          <div className="pos-state" role="alert">
            <h1>{q('expired')}</h1>
            <p className="muted">{partial ? t('arrived', { amount: `\u2066${zec(arrived(invoice))} ZEC\u2069` }) : q('expiredHint')}</p>
          </div>
        ) : (
          <>
            {partial && <p className="pos-notice" role="status">{q('partial', { amount: `\u2066${due} ZEC\u2069` })}</p>}
            <div className="pos-qr">
              <QRCode data={partial ? `zcash:${invoice.payment_address}?amount=${due}` : invoice.zcash_uri} size={260} dense />
            </div>
            <p className="muted">{q('stepWaiting')}{left !== null && <span className="mono"> · {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}</p>
          </>
        )}
        {cancelFailed && <p className="pos-notice" role="alert">{t('cancelFailed')}</p>}

        {status === 'confirmed' ? earlier && (
          <>
            {/* Already given to Lightspeed from this device: most likely a bill being split. */}
            <button className={`${given.has(invoice.invoice_id) ? 'btn' : 'btn-primary'} pos-big`} disabled={busy} onClick={() => setEarlier(false)}>{t('useEarlier')}</button>
            <button className={`${given.has(invoice.invoice_id) ? 'btn-primary' : 'btn'} pos-big`} disabled={busy} onClick={() => void open(attempt.current + 1)}>{t('newPayment')}</button>
            <Back label={q('back')} />
          </>
        ) : status === 'detected' || partial || cancelFailed ? (
          <>
            <Back label={t('leave')} />
            {status === 'expired' && <button className="btn pos-big" disabled={busy} onClick={() => void newCode()}>{t('newPayment')}</button>}
            {!expired && <p className="muted">{t('leaveHint')}</p>}
          </>
        ) : (
          <>
            {expired && <button className="btn-primary pos-big" disabled={busy} onClick={() => void newCode()}>{q('newCode')}</button>}
            <button className="btn btn-cancel pos-big" disabled={busy} onClick={() => void (status === 'expired' ? leave() : cancel())}>{q(expired ? 'back' : 'cancel')}</button>
          </>
        )}
      </>
    );
  }

  return (
    <div className="dash pos-app">
      <main className="pos-center"><div className="pos-panel pos-panel-text">{body}</div></main>
    </div>
  );
}
