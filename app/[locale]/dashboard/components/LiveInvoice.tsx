'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { api, type Invoice } from '@/lib/api';
import { fiatStr } from '@/lib/currency';
import { checkoutPath } from '@/lib/checkout-access';
import { CountdownTimer } from '@/components/CountdownTimer';
import { useToast } from '@/contexts/ToastContext';
import { Status } from './Status';
import { invoiceTitle, useDates, zec } from './format';

const OPEN = ['draft', 'pending', 'underpaid', 'detected'];

/** Follow an unfinished invoice over the checkout's status stream. */
export function useLiveInvoice(invoice: Invoice, onChange: () => void): Invoice {
  const [live, setLive] = useState<Partial<Invoice>>({});
  const changed = useRef(onChange);
  useEffect(() => { changed.current = onChange; });
  const open = OPEN.includes(invoice.status);

  useEffect(() => {
    if (!open) return;
    let last = '';
    const stream = api.streamInvoice(invoice.id);
    stream.addEventListener('status', e => {
      const { status, txid, received_zatoshis } = JSON.parse((e as MessageEvent).data);
      setLive({ status, detected_txid: txid, received_zatoshis });
      if (last && last !== status) changed.current();
      last = status;
      if (!OPEN.includes(status)) stream.close();
    });
    return () => stream.close();
  }, [invoice.id, open]);

  return open ? { ...invoice, ...live } : invoice;
}

export function InvoiceSummary({ invoice, displayCurrency }: { invoice: Invoice; displayCurrency: string }) {
  const t = useTranslations('dashboard.live');
  const { dateTime } = useDates();
  const waiting = invoice.status === 'pending' || invoice.status === 'underpaid';
  return (
    <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
      <div style={{ minWidth: 0 }}>
        <div className="amount">{fiatStr(invoice, displayCurrency)}</div>
        <div className="muted"><span className="mono">{zec(invoice.price_zatoshis)}</span> · {invoiceTitle(invoice)}</div>
      </div>
      <div style={{ textAlign: 'end', flex: 'none' }}>
        <Status status={invoice.status} />
        <div className="muted" style={{ marginTop: 6 }}>
          {waiting ? <>{t('expiresIn')} <CountdownTimer expiresAt={invoice.expires_at} /></>
            : invoice.status === 'expired' ? null
            : dateTime(invoice.confirmed_at || invoice.detected_at || invoice.created_at)}
        </div>
      </div>
    </div>
  );
}

const STEPS = ['waiting', 'detected', 'confirmed'] as const;

export function PaymentSteps({ status }: { status: string }) {
  const t = useTranslations('dashboard.live.steps');
  const now = status === 'confirmed' ? 3 : status === 'detected' ? 1 : 0;
  return (
    <ol className="steps" style={{ '--now': now ? 'var(--cp-purple)' : 'var(--cp-yellow)' } as React.CSSProperties}>
      {STEPS.map((step, i) => (
        <li key={step} data-state={i < now ? 'done' : i === now ? 'now' : undefined} aria-current={i === now ? 'step' : undefined}>
          {t(step)}<small>{t(`${step}Hint`)}</small>
        </li>
      ))}
    </ol>
  );
}

export function CheckoutLink({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('dashboard.live');
  const { showToast } = useToast();
  const path = checkoutPath(invoice.id, invoice.checkout_token);
  const url = `${window.location.origin}${path}`;
  return (
    <>
      <div className="copy-box">{url.split('#')[0]}</div>
      <div className="row actions">
        <button type="button" className="btn-primary" onClick={async () => { await navigator.clipboard.writeText(url); showToast(t('linkCopied')); }}>{t('copyLink')}</button>
        <a href={path} target="_blank" rel="noopener noreferrer" className="btn">{t('openCheckout')}</a>
      </div>
    </>
  );
}
