'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api, type MerchantInfo, type WebhookDelivery } from '@/lib/api';
import { validateWebhookUrl } from '@/lib/validation';
import { useToast } from '@/contexts/ToastContext';
import { paymentHref } from '../routes';
import { RevealedSecret, Setting } from '../components/Setting';
import { Status } from '../components/Status';
import { useDates } from '../components/format';

interface WebhooksTabProps {
  merchant: MerchantInfo;
  reloadMerchant: () => Promise<void>;
}

export function WebhooksTab({ merchant, reloadMerchant }: WebhooksTabProps) {
  const t = useTranslations('dashboard.webhooks');
  const { dateTime } = useDates();
  const [filter, setFilter] = useState<string>('all');
  const [page, setPage] = useState(0);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [total, setTotal] = useState(0);
  const [retrying, setRetrying] = useState<string | null>(null);
  const pageSize = 50;

  const fetchPage = useCallback(async (p: number, status: string) => {
    try {
      const data = await api.webhookHistory({
        status: status === 'all' ? undefined : status,
        limit: pageSize,
        offset: p * pageSize,
      });
      setDeliveries(data.deliveries);
      setTotal(data.total);
    } catch (e) {
      console.error('Failed to fetch webhooks', e);
    }
  }, []);

  const handleRetry = useCallback(async (deliveryId: string) => {
    setRetrying(deliveryId);
    try {
      const result = await api.retryWebhook(deliveryId);
      if (result.status === 'delivered') {
        setDeliveries(prev =>
          prev.map(d => d.id === deliveryId ? { ...d, status: 'delivered' as const } : d)
        );
      }
      await fetchPage(page, filter);
    } catch {
      // fetchPage will show the current state
      await fetchPage(page, filter);
    } finally {
      setRetrying(null);
    }
  }, [fetchPage, page, filter]);

  useEffect(() => { fetchPage(page, filter); }, [page, filter, fetchPage]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="stack">
      <div className="page-head"><div><h1>{t('pageTitle')}</h1><p>{t('intro')}</p></div><Link href="/docs/webhooks" className="btn">{t('readDocs')}</Link></div>
      <Endpoint merchant={merchant} reloadMerchant={reloadMerchant} />

      <div className="row-between">
        <h2>{t('title')}</h2>
        <div className="pills">
          {['all', 'delivered', 'pending', 'failed'].map(s => (
            <button key={s} type="button" className="pill" aria-pressed={filter === s} onClick={() => { setFilter(s); setPage(0); }}>{t(s)}</button>
          ))}
        </div>
      </div>

      {deliveries.length === 0 ? <div className="card empty-state">{merchant.webhook_url ? t('empty') : t('emptyNoUrl')}</div> : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th className="hide-phone">{t('colTime')}</th>
                <th>{t('colEvent')}</th>
                <th className="hide-phone">{t('colInvoice')}</th>
                <th>{t('colStatus')}</th>
                <th className="hide-phone">{t('colAttempts')}</th>
                <th className="end" aria-label={t('retry')} />
              </tr>
            </thead>
            <tbody>
              {deliveries.map(d => (
                <tr key={d.id}>
                  <td className="muted hide-phone" style={{ whiteSpace: 'nowrap' }}>{dateTime(d.created_at)}</td>
                  <td className="mono">{d.event_type || '—'}<div className="only-phone">{dateTime(d.created_at)}</div></td>
                  <td className="mono hide-phone"><Link href={paymentHref(d.invoice_id)} className="link">{d.invoice_id.slice(0, 8)}…</Link></td>
                  <td>
                    <Status status={d.status} />
                    {(d.response_status || d.response_error) && <div className="muted" style={{ fontSize: 12, maxWidth: 260, overflowWrap: 'anywhere' }}>{[d.response_status && `HTTP ${d.response_status}`, d.response_error].filter(Boolean).join(' · ')}</div>}
                  </td>
                  <td className="muted hide-phone">{d.attempts}</td>
                  <td className="end">{d.status === 'failed' && <button type="button" onClick={() => handleRetry(d.id)} disabled={retrying === d.id} className="btn btn-small">{retrying === d.id ? t('retrying') : t('retry')}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="row-between muted">
          <span>{page + 1} / {totalPages}</span>
          <div className="row">
            <button type="button" onClick={() => setPage(p => p - 1)} disabled={page === 0} className="btn">{t('prev')}</button>
            <button type="button" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages - 1} className="btn">{t('next')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Endpoint({ merchant, reloadMerchant }: WebhooksTabProps) {
  const t = useTranslations('dashboard.settings');
  const tc = useTranslations('dashboard.common');
  const { showToast } = useToast();
  const [url, setUrl] = useState(merchant.webhook_url || '');
  const [saving, setSaving] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = url ? validateWebhookUrl(url) : null;
    if (err) { showToast(err, true); return; }
    setSaving(true);
    try {
      await api.updateMe({ webhook_url: url });
      showToast(url ? t('toastWebhookSaved') : t('toastWebhookRemoved'));
      await reloadMerchant();
    } catch { showToast(t('toastFailedWebhook'), true); }
    setSaving(false);
  };

  const regenerate = async () => {
    if (!confirm(t('confirmRegenWebhook'))) return;
    try {
      setSecret((await api.regenerateWebhookSecret()).webhook_secret);
      showToast(t('toastWebhookSecretRegen'));
      await reloadMerchant();
    } catch { showToast(t('toastFailedRegen'), true); }
  };

  return (
    <section className="card settings-group">
      <Setting title={t('webhookUrl')} help={t('webhookUrlHelp')}>
        <form onSubmit={save} className="input-row">
          <input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder={t('webhookPlaceholder')} aria-label={t('webhookUrl')} className="input mono" />
          <button type="submit" className="btn" disabled={saving || url === (merchant.webhook_url || '')}>{tc('save')}</button>
        </form>
      </Setting>
      <Setting title={t('webhookSecret')} help={t('webhookSecretHelp')}>
        {secret && <RevealedSecret title={t('newSecret')} value={secret} />}
        <div className="row">
          <span className="mono muted grow">{merchant.webhook_secret_preview ? `${merchant.webhook_secret_preview.slice(0, 12)}••••••••` : t('notGenerated')}</span>
          <button type="button" onClick={regenerate} className="btn">{t('regenerate')}</button>
        </div>
      </Setting>
    </section>
  );
}
