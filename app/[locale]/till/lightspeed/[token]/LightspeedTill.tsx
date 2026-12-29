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

type Problem = 'link' | 'removed' | 'refund' | 'failed' | 'noSale' | 'otherAmount';

const zec = (zatoshis: number) => (zatoshis / 1e8).toFixed(8);

/** What this device did with a sale's payments. Frames may be denied storage, so this only guides staff. */
const memory = {
  get: (key: string) => { try { return localStorage.getItem(`till-${key}`); } catch { return null; } },
  set: (key: string, value: string) => { try { localStorage.setItem(`till-${key}`, value); } catch { /* not remembered */ } },
};
const wasGiven = (id: string) => memory.get(`given:${id}`) !== null;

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
  /** When the code expires, by this device's clock. */
  const [deadline, setDeadline] = useState(0);
  /** An earlier payment of this sale, for another amount. */
  const [other, setOther] = useState<TillInvoice | null>(null);
  const sale = useRef<{ amount: number; reference: string; key: string } | null>(null);
  const attempt = useRef(0);
  /** Set once the sale is accepted or left. Nothing more is told to Lightspeed about it. */
  const over = useRef(false);

  // One request at a time, so that an old answer can never replace a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inTurn = useCallback(<T,>(request: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(request);
    queue.current = result.catch(() => {});
    return result;
  }, []);

  const show = useCallback((next: TillInvoice) => {
    setInvoice(next);
    setDeadline(Date.now() + next.seconds_left * 1000);
  }, []);

  /** Earlier payments that staff were told about and chose to settle with the customer. */
  const seen = useRef(new Set<string>());

  /**
   * An earlier payment of the sale that may still count or hold money: one for another amount,
   * or, when a code is replaced, any that money arrived for too late. An unpaid one is closed on the way, so only one code can be paid.
   */
  const unfinished = useCallback(async (saleId: string, replace: boolean) => {
    for (const made of await api.forSale(saleId)) {
      const id = made.invoice_id;
      if (seen.current.has(id) || (made.amount === amount && !(replace && made.status === 'expired'))) continue;
      const last = made.amount !== amount && made.status === 'pending' ? await api.cancel(id) : made;
      const over = last.status === 'refunded' || (last.status === 'expired' && !arrived(last))
        || (last.status === 'confirmed' && wasGiven(id));
      if (!over) return last;
    }
    return null;
  }, [api, amount]);

  const open = useCallback(async (from: number, replace = false) => {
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
      const wanted = sale.current;
      // In one turn, so that nothing is learned about the old code between looking and replacing it.
      const { earlier, opened } = await inTurn(async () => {
        const earlier = await unfinished(wanted.key, replace);
        return { earlier, opened: earlier ? null : await openInvoice(api, wanted, from) };
      });
      if (earlier) {
        if (earlier.amount === amount) {
          show(earlier);
        } else {
          setOther(earlier);
          setProblem('otherAmount');
        }
      }
      if (!opened) {
        setBusy(false);
        return;
      }
      attempt.current = opened.attempt;
      setEarlier(!opened.isNew && opened.invoice.status === 'confirmed');
      show(opened.invoice);
    } catch (e) {
      setProblem(e instanceof TillError && e.status === 401 ? 'removed' : 'failed');
    }
    setBusy(false);
  }, [api, amount, origin, inTurn, show, unfinished]);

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
    const refresh = () => inTurn(async () => {
      if (!live) return;
      const next = await api.get(id);
      if (live) show(next);
    }).catch(e => {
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
  }, [api, id, settled, inTurn, show]);

  const accept = useCallback((paid: TillInvoice) => {
    if (!origin || over.current) return;
    over.current = true;
    memory.set(`given:${paid.invoice_id}`, '1');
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
      const next = await inTurn(() => api.cancel(invoice.invoice_id));
      show(next);
      // Anything else means a payment got there first: stay and show it.
      if (next.status === 'expired' && !arrived(next)) leave();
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
      // Staff have seen that money arrived. Otherwise ask again: it may have, just now.
      const told = invoice.status === 'expired' && arrived(invoice) > 0;
      if (told) seen.current.add(invoice.invoice_id);
      const last = told ? invoice : await inTurn(() => api.cancel(invoice.invoice_id));
      if (last.status === 'expired' && (told || !arrived(last))) return void await open(attempt.current + 1, true);
      show(last);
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
        <p className="pos-notice" role="alert">{t(problem, { amount: other ? `\u2066${money(other.amount, other.currency)}\u2069` : '' })}</p>
        {(problem === 'failed' || problem === 'noSale') && <button className="btn-primary pos-big" disabled={busy} onClick={() => void open(attempt.current)}>{t('retry')}</button>}
        {origin && <Back label={q('back')} />}
        {problem === 'otherAmount' && <button className="btn pos-big" disabled={busy} onClick={() => { if (other) seen.current.add(other.invoice_id); void open(0); }}>{t('newPayment')}</button>}
      </>
    );
  } else if (!invoice) {
    body = <div className="pos-state" role="status"><span className="pos-spinner" aria-hidden="true" /><p className="muted">{t('starting')}</p></div>;
  } else {
    const { status } = invoice;
    const partial = arrived(invoice) > 0 && (status === 'underpaid' || status === 'expired');
    const due = zec(Math.max(0, invoice.price_zatoshis - (status === 'underpaid' ? invoice.received_zatoshis : 0)));
    const left = now ? Math.max(0, Math.floor((deadline - now) / 1000)) : null;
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
            <p className="muted">{t(!earlier ? 'paidHint' : wasGiven(invoice.invoice_id) ? 'givenHint' : 'earlierHint')}</p>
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
            <button className={`${wasGiven(invoice.invoice_id) ? 'btn' : 'btn-primary'} pos-big`} disabled={busy} onClick={() => setEarlier(false)}>{t('useEarlier')}</button>
            <button className={`${wasGiven(invoice.invoice_id) ? 'btn-primary' : 'btn'} pos-big`} disabled={busy} onClick={() => void open(attempt.current + 1)}>{t('newPayment')}</button>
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
