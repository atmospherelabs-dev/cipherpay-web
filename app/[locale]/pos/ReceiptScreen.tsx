'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { cents, money } from './money';
import type { Sale } from './page';

interface ReceiptScreenProps {
  sale: Sale;
  merchantName: string;
  onNewSale: () => void;
}

const AUTO_RETURN_S = 10;

export function ReceiptScreen({ sale: { invoice, tip }, merchantName, onNewSale }: ReceiptScreenProps) {
  const t = useTranslations('pos.receipt');
  const locale = useLocale();
  const [left, setLeft] = useState(AUTO_RETURN_S);
  const [time] = useState(() => new Date().toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }));

  useEffect(() => {
    if (left <= 0) {
      onNewSale();
      return;
    }
    const timer = setTimeout(() => setLeft(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left, onNewSale]);

  return (
    <div className="pos-center" onPointerDown={() => setLeft(AUTO_RETURN_S)}>
      <div className="pos-panel pos-panel-text">
        <span className="tick">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
        </span>
        <div role="status">
          <h1>{t('paymentReceived')}</h1>
          <p className="muted">{t('handOver')}</p>
        </div>

        <div className="pos-receipt" id="pos-receipt-print">
          <strong>{merchantName || 'CipherPay'}</strong>
          <dl className="pos-sums">
            {tip > 0 && (
              <>
                <div><dt>{t('subtotal')}</dt><dd>{money(cents(invoice.amount - tip), invoice.currency)}</dd></div>
                <div><dt>{t('tip')}</dt><dd>{money(tip, invoice.currency)}</dd></div>
              </>
            )}
            <div className="pos-total"><dt>{t('total')}</dt><dd>{money(invoice.amount, invoice.currency)}</dd></div>
            <div><dt>ZEC</dt><dd className="mono">{invoice.price_zec.toFixed(8)}</dd></div>
            <div><dt>{t('invoice')}</dt><dd className="mono">{invoice.memo_code}</dd></div>
            <div><dt>{t('time')}</dt><dd>{time}</dd></div>
          </dl>
        </div>

        <div className="pos-actions">
          <button className="btn pos-big" onClick={() => window.print()}>{t('print')}</button>
          <button className="btn-primary pos-big" onClick={onNewSale}>{t('newSale')}</button>
        </div>
        <p className="muted">{t('autoReturn', { seconds: left })}</p>
      </div>
    </div>
  );
}
