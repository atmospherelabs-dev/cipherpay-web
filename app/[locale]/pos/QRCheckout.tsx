'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { QRCode } from '@/components/QRCode';
import { money } from './money';
import type { Sale } from './page';

interface QRCheckoutProps {
  sale: Sale;
  /** Both resolve to false if the server could not be reached. */
  onCancel: () => Promise<boolean>;
  onNewCode: () => Promise<boolean>;
  onNextSale: () => void;
}

function useSecondsLeft(expiresAt: string) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return left;
}

export function QRCheckout({ sale, onCancel, onNewCode, onNextSale }: QRCheckoutProps) {
  const t = useTranslations('pos.qr');
  const { invoice, status, tip, receivedZatoshis } = sale;
  const left = useSecondsLeft(invoice.expires_at);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'failed' | 'cancelFailed' | null>(null);

  const detected = status === 'detected';
  const partial = receivedZatoshis > 0 && !detected;
  // A part payment gives the customer more time, which only the server knows.
  const expired = !detected && (status === 'expired' || (left === 0 && !partial));
  const dueZatoshis = Math.round(invoice.price_zec * 1e8) - (partial && !expired ? receivedZatoshis : 0);
  const dueZec = (dueZatoshis / 1e8).toFixed(8);

  const run = async (action: () => Promise<boolean>, error: 'failed' | 'cancelFailed') => {
    setBusy(true);
    setFailed(null);
    if (!await action()) setFailed(error);
    setBusy(false);
  };
  /** Money has arrived or may still arrive, so the sale stays on the register and is not charged again. */
  const keep = detected || (partial && !expired) || failed === 'cancelFailed';

  return (
    <div className="pos-center">
      <div className="pos-panel pos-panel-text">
        <div>
          <div className="pos-amount">{money(invoice.amount, invoice.currency)}</div>
          <div className="mono muted">{'\u2066'}{dueZec} ZEC{'\u2069'}</div>
          {tip > 0 && <div className="muted">{t('includesTip', { amount: money(tip, invoice.currency) })}</div>}
        </div>

        {expired ? (
          <div className="pos-state" role="alert">
            <h1>{t('expired')}</h1>
            <p className="muted">{partial ? t('arrived', { amount: `\u2066${(receivedZatoshis / 1e8).toFixed(8)} ZEC\u2069` }) : t('expiredHint')}</p>
          </div>
        ) : detected ? (
          <div className="pos-state" role="status">
            <span className="pos-spinner" aria-hidden="true" />
            <h1>{t('detected')}</h1>
            <p className="muted">{t('detectedHint')}</p>
          </div>
        ) : (
          <>
            {partial && <p className="pos-notice" role="status">{t('partial', { amount: `\u2066${dueZec} ZEC\u2069` })}</p>}
            <div className="pos-qr">
              <QRCode data={partial ? `zcash:${invoice.payment_address}?amount=${dueZec}` : invoice.zcash_uri} size={280} dense />
            </div>
          </>
        )}

        {!expired && (
          <ol className="steps" style={{ '--now': detected ? 'var(--cp-purple)' : 'var(--cp-yellow)' } as React.CSSProperties}>
            <li data-state={detected ? 'done' : 'now'}>{t('stepWaiting')}{!detected && !partial && left !== null && <small className="mono">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</small>}</li>
            <li data-state={detected ? 'now' : undefined}>{t('stepDetected')}</li>
            <li>{t('stepConfirmed')}<small>{t('stepConfirmedHint')}</small></li>
          </ol>
        )}

        {failed && <p className="pos-notice" role="alert">{t(failed)}</p>}

        {keep && (
          <>
            <button className="btn pos-big" onClick={onNextSale}>{t('nextSale')}</button>
            <p className="muted">{t('nextSaleHint')}</p>
          </>
        )}
        {!detected && (!partial || expired) && (
          <>
            {expired && !partial && <button className="btn-primary pos-big" disabled={busy} onClick={() => run(onNewCode, 'failed')}>{t('newCode')}</button>}
            <button className="btn btn-cancel pos-big" disabled={busy} onClick={() => run(onCancel, 'cancelFailed')}>{t(expired ? 'back' : 'cancel')}</button>
          </>
        )}
      </div>
    </div>
  );
}
