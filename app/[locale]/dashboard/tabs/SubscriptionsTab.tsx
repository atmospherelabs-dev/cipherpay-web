'use client';

import { memo, useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { api, type Subscription, type Product } from '@/lib/api';
import { CopyButton } from '@/components/CopyButton';
import { Spinner } from '@/components/Spinner';
import { useToast } from '@/contexts/ToastContext';
import { currencySymbol } from '@/lib/currency';
import { Status } from '../components/Status';
import { useDates } from '../components/format';

interface SubscriptionsTabProps {
  products: Product[];
}

export const SubscriptionsTab = memo(function SubscriptionsTab({
  products,
}: SubscriptionsTabProps) {
  const t = useTranslations('dashboard.subscriptions');
  const ti = useTranslations('dashboard.products');
  const { date } = useDates();
  const { showToast } = useToast();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<{ id: string; atPeriodEnd: boolean } | null>(null);
  const [pausingId, setPausingId] = useState<string | null>(null);
  const [resumingId, setResumingId] = useState<string | null>(null);

  const loadSubs = useCallback(async () => {
    try {
      setSubs(await api.listSubscriptions());
    } catch {
      showToast(t('loadError'), true);
    } finally {
      setLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => { loadSubs(); }, [loadSubs]);

  const priceMap = new Map<string, { productName: string; amount: number; currency: string; interval: string | null }>();
  for (const prod of products) {
    if (prod.prices) {
      for (const p of prod.prices) {
        priceMap.set(p.id, {
          productName: prod.name,
          amount: p.unit_amount,
          currency: p.currency,
          interval: p.billing_interval,
        });
      }
    }
  }

  const handleCancel = async (id: string, atPeriodEnd: boolean) => {
    setCancelingId(id);
    setConfirmCancel(null);
    try {
      await api.cancelSubscription(id, atPeriodEnd);
      showToast(atPeriodEnd ? t('canceledAtEnd') : t('canceledNow'));
      await loadSubs();
    } catch {
      showToast(t('cancelError'), true);
    } finally {
      setCancelingId(null);
    }
  };

  const handlePause = async (id: string) => {
    setPausingId(id);
    try {
      await api.pauseSubscription(id);
      showToast(t('pauseScheduled'));
      await loadSubs();
    } catch {
      showToast(t('pauseError'), true);
    } finally {
      setPausingId(null);
    }
  };

  const handleResume = async (id: string) => {
    setResumingId(id);
    try {
      await api.resumeSubscription(id);
      showToast(t('resumed'));
      await loadSubs();
    } catch {
      showToast(t('resumeError'), true);
    } finally {
      setResumingId(null);
    }
  };

  if (loading) return <div className="empty-state"><Spinner size={20} /></div>;

  // Scheduled changes are what a merchant needs to see first.
  const stateOf = (sub: Subscription) => sub.status !== 'active' ? sub.status
    : sub.pause_at_period_end ? 'pausing' : sub.cancel_at_period_end ? 'canceling' : 'active';
  const busy = (sub: Subscription) => [cancelingId, pausingId, resumingId].includes(sub.id);
  const sorted = [...subs].sort((a, b) => Number(a.status === 'canceled') - Number(b.status === 'canceled'));

  return (
    <div className="stack">
      <div className="page-head"><div><h1>{t('title')}</h1>{sorted.length > 0 && <p>{t('noActiveHint')}</p>}</div></div>
      {sorted.length === 0 && <div className="card empty-state"><h2>{t('noActive')}</h2><p>{t('noActiveHint')}</p></div>}
      {sorted.map(sub => {
        const price = priceMap.get(sub.price_id);
        const state = stateOf(sub);
        return (
          <section key={sub.id} className="card card-tight stack-s">
            <div className="row-between">
              <h2 className="row" style={{ gap: 8 }}>{sub.label || price?.productName || t('subscription')}<Status status={state} /></h2>
              {price && <span className="mono">{currencySymbol(price.currency)}{price.amount.toFixed(2)} / {ti(`interval.${price.interval || 'month'}`)}</span>}
            </div>
            <div className="muted">
              {state === 'canceled' ? sub.canceled_at && date(sub.canceled_at)
                : state === 'pausing' ? t('pausesOn', { date: date(sub.current_period_end) })
                : state === 'canceling' ? t('cancelsOn', { date: date(sub.current_period_end) })
                : `${t('period')}: ${date(sub.current_period_start)} – ${date(sub.current_period_end)}`}
              {` · ${t('created')}: ${date(sub.created_at)}`}
              {' · '}<span className="mono">{sub.id.slice(0, 12)}…</span> <CopyButton text={sub.id} label="" />
            </div>
            {state !== 'canceled' && state !== 'canceling' && (
              <div className="row" style={{ gap: 8 }}>
                {confirmCancel?.id === sub.id ? (
                  <>
                    {state === 'active' && <button type="button" className="btn btn-small" disabled={busy(sub)} onClick={() => handleCancel(sub.id, true)}>{t('cancelAtEnd')}</button>}
                    <button type="button" className="btn btn-small btn-danger" disabled={busy(sub)} onClick={() => handleCancel(sub.id, false)}>{t('cancelNow')}</button>
                    <button type="button" className="btn btn-small btn-cancel" onClick={() => setConfirmCancel(null)}>{t('nevermind')}</button>
                  </>
                ) : (
                  <>
                    {state === 'active' && <button type="button" className="btn btn-small" disabled={busy(sub)} onClick={() => handlePause(sub.id)}>{t('pause')}</button>}
                    {state === 'paused' && <button type="button" className="btn btn-small" disabled={busy(sub)} onClick={() => handleResume(sub.id)}>{t('resume')}</button>}
                    {state === 'pausing' && <button type="button" className="btn btn-small" disabled={busy(sub)} onClick={() => handleResume(sub.id)}>{t('undoPause')}</button>}
                    {(state === 'active' || state === 'paused') && <button type="button" className="btn btn-small" disabled={busy(sub)} onClick={() => setConfirmCancel({ id: sub.id, atPeriodEnd: true })}>{t('cancel')}</button>}
                  </>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
});
