'use client';

import { memo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api, type BillingSummary, type BillingCycle, type ZecRates } from '@/lib/api';
import { checkoutPath } from '@/lib/checkout-access';
import { useToast } from '@/contexts/ToastContext';
import { Spinner } from '@/components/Spinner';
import { paymentHref } from '../routes';
import { Status } from '../components/Status';
import { approxFiat, useDates } from '../components/format';
import { ReferralBilling } from './ReferralBilling';
import { CrosschainBilling } from './CrosschainBilling';

interface BillingTabProps {
  billing: BillingSummary | null;
  billingHistory: BillingCycle[];
  reloadBilling: () => void;
  zecRates: ZecRates | null;
  displayCurrency: string;
}

const TIERS = [
  { id: 'new', grace: 7, suspend: 7 },
  { id: 'standard', grace: 7, suspend: 14 },
  { id: 'trusted', grace: 14, suspend: 30 },
] as const;

const zecAmount = (zec: number) => `${zec.toFixed(8)} ZEC`;
const daysUntil = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

export const BillingTab = memo(function BillingTab({
  billing, billingHistory, reloadBilling, zecRates, displayCurrency,
}: BillingTabProps) {
  const { showToast } = useToast();
  const t = useTranslations('dashboard.billing');
  const { date } = useDates();
  const [settling, setSettling] = useState(false);

  if (!billing) return <div className="empty-state"><Spinner size={20} /></div>;

  const settle = async () => {
    setSettling(true);
    try {
      const resp = await api.settleBilling();
      showToast(t('toastSettlement', { amount: resp.outstanding_zec.toFixed(8) }));
      if (resp.invoice_id) window.open(checkoutPath(resp.invoice_id), '_blank');
      reloadBilling();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('toastFailedSettle'), true);
    }
    setSettling(false);
  };

  const cycle = billing.current_cycle;
  const outstanding = billing.outstanding_zec > 0.00001 ? billing.outstanding_zec : 0;
  const minimum = billing.min_settlement_zec || 0.05;
  const fiat = approxFiat(outstanding * 1e8, zecRates, displayCurrency);
  const past = billingHistory.filter(c => c.status !== 'open');
  const crosschain = billing.crosschain;
  const settlement = billing.settlement_invoice_status;
  const paidCycles = Math.min(3, billingHistory.filter(c => ['paid', 'carried_over'].includes(c.status)).length);
  const tier = TIERS.findIndex(x => x.id === billing.trust_tier);

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('title')}</h1><p>{t('intro')}</p></div>
        {billing.fee_enabled && <Status status={billing.billing_status} />}
      </div>

      {billing.fee_enabled ? (
        <>
          <section className="card stack">
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="muted">{t('outstanding')}</div>
                <div className="amount mono">{zecAmount(outstanding)}</div>
                <div className="muted">
                  {!outstanding ? t('nothingDue')
                    : settlement === 'detected' ? t('paymentDetected')
                    : settlement === 'confirmed' ? t('paymentConfirmed')
                    : cycle?.status === 'past_due' || cycle?.status === 'suspended' ? t('overdue')
                    : outstanding < minimum ? t('belowMinimum', { min: minimum.toFixed(2) })
                    : cycle?.grace_until ? t('dueOn', { date: date(cycle.grace_until), days: daysUntil(cycle.grace_until) })
                    : fiat && `≈ ${fiat}`}
                </div>
              </div>
              {outstanding > 0 && settlement !== 'detected' && settlement !== 'confirmed' && (
                settlement === 'pending' && cycle?.settlement_invoice_id
                  ? <a href={checkoutPath(cycle.settlement_invoice_id)} target="_blank" rel="noopener noreferrer" className="btn-primary">{t('payInvoice')}</a>
                  : <button type="button" onClick={settle} disabled={settling} className="btn-primary">{settling ? t('creatingInvoice') : t('payFees')}</button>
              )}
            </div>
            {outstanding > 0 && outstanding < minimum && (
              <div className="bar-track" role="img" aria-label={`${outstanding.toFixed(4)} / ${minimum.toFixed(2)} ZEC`}><div style={{ width: `${(outstanding / minimum) * 100}%` }} /></div>
            )}
          </section>

          <section className="card stack-s">
            <h2>{t('currentCycle')}</h2>
            {cycle ? (
              <dl className="details">
                <dt>{t('period')}</dt><dd>{date(cycle.period_start)} – {date(cycle.period_end)}</dd>
                <dt>{t('feeRate')}</dt><dd>{(billing.fee_rate * 100).toFixed(1)}%</dd>
                <dt>{t('totalFees')}</dt><dd className="mono">{zecAmount(billing.total_fees_zec)}</dd>
                <dt>{t('autoCollected')}</dt><dd className="mono">{zecAmount(billing.auto_collected_zec)}</dd>
              </dl>
            ) : <p className="muted">{t('noCycle')}</p>}
            {!!billing.verifying_payment_fees && <p role="status" className="muted">{t('feesVerifying', { count: billing.verifying_payment_fees })}</p>}
            <details>
              <summary>{t('howItWorks')}</summary>
              <p className="muted">{t('howItWorksDesc', { rate: (billing.fee_rate * 100).toFixed(1) })}</p>
            </details>
          </section>
        </>
      ) : <section className="card stack-s"><h2>{t('directZec')}</h2><p className="muted">{t('directDisabled')}</p></section>}

      {crosschain && (crosschain.enabled || crosschain.collected_count > 0 || (crosschain.provider_handled_count ?? 0) > 0 || crosschain.pending_count > 0) && (
        <CrosschainBilling summary={crosschain} />
      )}

      {past.length > 0 && (
        <section className="card table-card" style={{ paddingTop: 16 }}>
          <h2 style={{ padding: '0 12px 8px' }}>{t('pastCycles')}</h2>
          <table className="table">
            <thead><tr><th>{t('period')}</th><th className="end">{t('totalFees')}</th><th className="end hide-phone">{t('autoCollected')}</th><th className="end">{t('status')}</th></tr></thead>
            <tbody>
              {past.map(c => (
                <tr key={c.id}>
                  <td>{c.settlement_invoice_id ? <Link href={paymentHref(c.settlement_invoice_id)} className="link">{date(c.period_start)} – {date(c.period_end)}</Link> : <>{date(c.period_start)} – {date(c.period_end)}</>}</td>
                  <td className="mono end">{c.total_fees_zec.toFixed(8)}</td>
                  <td className="mono end hide-phone">{c.auto_collected_zec.toFixed(8)}</td>
                  <td className="end"><Status status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {billing.fee_enabled && (
        <section className="card stack-s">
          <h2>{t('trustTier')}</h2>
          <p className="muted">{t('tierIntro')}{tier >= 0 && tier < 2 && ` ${t('tierProgress', { current: paidCycles, target: 3, next: t(`tiers.${TIERS[tier + 1].id}`) })}`}</p>
          <ul className="items">
            {TIERS.map((x, i) => (
              <li key={x.id}>
                <span className="row" style={{ gap: 8 }}>{t(`tiers.${x.id}`)}{i === tier && <span className="status-badge status-confirmed">{t('yourTier')}</span>}</span>
                <span className="muted" style={{ textAlign: 'end' }}>{t('tierTerms', { grace: x.grace, suspend: x.suspend })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {billing.referrals && <ReferralBilling summary={billing.referrals} assets={crosschain?.assets.map(a => a.asset) || []} reload={reloadBilling} />}
    </div>
  );
});
