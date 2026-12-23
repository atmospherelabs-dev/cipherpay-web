'use client';
import { checkoutPath } from '@/lib/checkout-access';

import { memo, useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { api, type Invoice, type Product, type ZecRates } from '@/lib/api';
import type { TabAction } from '../DashboardClient';
import { CopyButton } from '@/components/CopyButton';
import { Spinner } from '@/components/Spinner';
import { RefundModal } from '../components/RefundModal';
import { currencySymbol, fiatPrice, fiatStr, invoiceRateLabel, SUPPORTED_CURRENCIES } from '@/lib/currency';
import { useToast } from '@/contexts/ToastContext';

interface InvoicesTabProps {
  invoices: Invoice[];
  loadingInvoices: boolean;
  reloadInvoices: () => void;
  products: Product[];
  zecRates: ZecRates | null;
  displayCurrency: string;
  checkoutOrigin: string;
  initialAction?: TabAction;
  initialInvoiceId?: string;
  initialStatusFilter?: string;
  clearAction?: () => void;
  isTestnet: boolean;
}

function getInvoiceType(inv: Invoice, recurringPriceIds: Set<string>): 'billing' | 'recurring' | 'payment' | 'donation' {
  if (inv.is_donation) return 'donation';
  if (inv.product_name === 'Fee Settlement') return 'billing';
  if (inv.price_id && recurringPriceIds.has(inv.price_id)) return 'recurring';
  return 'payment';
}

const TYPE_BADGE_STYLE = { color: 'var(--cp-text-muted)', bg: 'rgba(255,255,255,0.05)' };

export const InvoicesTab = memo(function InvoicesTab({
  invoices, loadingInvoices, reloadInvoices, products, displayCurrency, checkoutOrigin,
  initialAction, initialInvoiceId, initialStatusFilter, clearAction, isTestnet,
}: InvoicesTabProps) {
  const { showToast } = useToast();
  const t = useTranslations('dashboard.invoices');
  const te = useTranslations('dashboard.events');
  const tc = useTranslations('common');
  const sym = currencySymbol(displayCurrency);

  const recurringPriceIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of products) {
      for (const price of (p.prices || [])) {
        if (price.price_type === 'recurring') ids.add(price.id);
      }
    }
    return ids;
  }, [products]);

  const [expandedInvoice, setExpandedInvoice] = useState<string | null>(null);
  const [refundingInvoiceId, setRefundingInvoiceId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [showPayLinkForm, setShowPayLinkForm] = useState(false);

  useEffect(() => {
    if (initialAction === 'create-paylink') {
      setShowPayLinkForm(true);
      clearAction?.();
    }
  }, [initialAction, clearAction]);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
    }
    if (initialInvoiceId && !loadingInvoices) {
      setExpandedInvoice(initialInvoiceId);
      requestAnimationFrame(() => {
        document.getElementById(`invoice-${initialInvoiceId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    if (initialInvoiceId || initialStatusFilter) {
      clearAction?.();
    }
  }, [initialInvoiceId, initialStatusFilter, clearAction, loadingInvoices]);
  const [payLinkAmount, setPayLinkAmount] = useState('');
  const [payLinkDesc, setPayLinkDesc] = useState('');
  const [payLinkCurrency, setPayLinkCurrency] = useState<string>(displayCurrency);
  const [payLinkCreating, setPayLinkCreating] = useState(false);
  const [payLinkResult, setPayLinkResult] = useState<string | null>(null);

  const createPaymentLink = async () => {
    const amount = parseFloat(payLinkAmount);
    if (!amount || amount <= 0) {
      showToast(t('toastValidAmount'), true);
      return;
    }
    setPayLinkCreating(true);
    try {
      const resp = await api.createInvoice({
        product_name: payLinkDesc || undefined,
        amount: Math.round(amount * 100) / 100,
        currency: payLinkCurrency,
      });
      const link = `${checkoutOrigin}${checkoutPath(resp.invoice_id)}`;
      setPayLinkResult(link);
      reloadInvoices();
      showToast(t('toastLinkCreated'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('toastFailedCreateLink'), true);
    }
    setPayLinkCreating(false);
  };

  const cancelInvoice = async (id: string) => {
    try { await api.cancelInvoice(id); reloadInvoices(); showToast(t('toastCancelled')); }
    catch { showToast(t('toastFailedCancel'), true); }
  };

  const exportInvoicesCSV = () => {
    const headers = ['Reference', 'Product', 'Status', 'Amount', 'Currency', 'Price (ZEC)', 'Received (ZEC)', 'Rate at Creation', 'Rate at Confirmation', 'Fiat at Confirmation', 'Created', 'Confirmed', 'Refunded', 'Refund TxID', 'TxID'];
    const rows = invoices.map(inv => [
      inv.memo_code,
      inv.product_name || '',
      inv.status,
      fiatPrice(inv, displayCurrency).toFixed(2),
      inv.amount != null ? inv.currency || 'EUR' : displayCurrency === 'USD' && inv.price_usd ? 'USD' : 'EUR',
      inv.price_zec.toFixed(8),
      inv.received_zatoshis > 0 ? (inv.received_zatoshis / 1e8).toFixed(8) : '',
      inv.zec_rate_at_creation?.toFixed(4) ?? '',
      inv.confirmed_rate?.toFixed(4) ?? '',
      inv.confirmed_fiat_amount?.toFixed(2) ?? '',
      inv.created_at,
      inv.confirmed_at || '',
      inv.refunded_at || '',
      inv.refund_txid || '',
      inv.detected_txid || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cipherpay-invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">{t('title')}</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button onClick={() => { setShowPayLinkForm(!showPayLinkForm); setPayLinkResult(null); }} className="btn btn-small">
              {showPayLinkForm ? tc('cancel') : t('paymentLink')}
            </button>
            {invoices.length > 0 && (
              <button onClick={exportInvoicesCSV} className="btn btn-small">{t('exportCsv')}</button>
            )}
            <button onClick={reloadInvoices} className="btn btn-small">{tc('refresh')}</button>
          </div>
        </div>
        <div className="panel-subtitle">
          {t('subtitle')}
        </div>

        {showPayLinkForm && (
          <div className="panel-body" style={{ borderBottom: '1px solid var(--cp-border)' }}>
            <div style={{ fontSize: 10, color: 'var(--cp-text-dim)', letterSpacing: 1, marginBottom: 8 }}>{t('createPaymentLink')}</div>
            <div className="form-group">
              <label className="form-label">{t('amountLabel')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="number" value={payLinkAmount} onChange={(e) => setPayLinkAmount(e.target.value)} placeholder="50.00" step="any" min="0.001" className="input" style={{ flex: 1 }} />
                <select
                  value={payLinkCurrency}
                  onChange={(e) => setPayLinkCurrency(e.target.value)}
                  className="input"
                  style={{ width: 80, textAlign: 'center' }}
                >
                  {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">{t('descLabel')}</label>
              <input type="text" value={payLinkDesc} onChange={(e) => setPayLinkDesc(e.target.value)} placeholder={t('descPlaceholder')} className="input" />
            </div>
            <button onClick={createPaymentLink} disabled={payLinkCreating} className="btn-primary" style={{ width: '100%', opacity: payLinkCreating ? 0.5 : 1 }}>
              {payLinkCreating ? t('creatingLink') : t('createLink')}
            </button>
            {payLinkResult && (
              <div style={{ marginTop: 12, background: 'var(--cp-bg)', border: '1px solid var(--cp-green)', borderRadius: 4, padding: 12 }}>
                <div style={{ fontSize: 10, letterSpacing: 1, color: 'var(--cp-green)', marginBottom: 6 }}>{t('linkReady')}</div>
                <div style={{ fontSize: 10, color: 'var(--cp-text)', wordBreak: 'break-all', fontFamily: 'monospace', marginBottom: 8 }}>
                  {payLinkResult}
                </div>
                <CopyButton text={payLinkResult} label={t('copyLink')} />
              </div>
            )}
          </div>
        )}

        {!loadingInvoices && invoices.length > 0 && (() => {
          const hasEvents = invoices.some(i => !!i.is_event);
          const hasLuma = invoices.some(i => !!i.is_luma);
          const hasRecurring = invoices.some(i => getInvoiceType(i, recurringPriceIds) === 'recurring');
          const hasDonations = invoices.some(i => !!i.is_donation);
          const typeFilters: { key: string; label: string; match: (i: Invoice) => boolean }[] = [
            { key: 'all', label: t('typeAll'), match: () => true },
            { key: 'payments', label: t('typeOneTime'), match: (i) => !i.is_event && !i.is_donation && getInvoiceType(i, recurringPriceIds) === 'payment' },
          ];
          if (hasDonations) typeFilters.push({ key: 'donations', label: 'DONATIONS', match: (i) => !!i.is_donation });
          if (hasRecurring) typeFilters.push({ key: 'recurring', label: t('typeRecurring'), match: (i) => getInvoiceType(i, recurringPriceIds) === 'recurring' });
          if (hasEvents) typeFilters.push({ key: 'tickets', label: t('typeTickets'), match: (i) => !!i.is_event && !i.is_luma });
          if (hasLuma) typeFilters.push({ key: 'luma', label: t('typeLuma'), match: (i) => !!i.is_luma });

          const statuses = ['all', ...Array.from(new Set(invoices.map(i => i.status)))];
          return (
            <div style={{ padding: '0 18px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {typeFilters.length > 2 && (
                <div className="dash-filter-pills" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {typeFilters.map(tf => {
                    const isActive = typeFilter === tf.key;
                    const count = invoices.filter(tf.match).length;
                    return (
                      <button
                        key={tf.key}
                        onClick={() => setTypeFilter(tf.key)}
                        style={{
                          background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
                          border: `1px solid ${isActive ? 'var(--cp-text-dim)' : 'var(--cp-border)'}`,
                          borderRadius: 4, padding: '3px 8px', cursor: 'pointer',
                          fontSize: 9, fontFamily: 'inherit', letterSpacing: 0.5,
                          color: isActive ? 'var(--cp-text)' : 'var(--cp-text-dim)',
                          transition: 'all 0.15s',
                        }}
                      >
                        {tf.label} <span style={{ opacity: 0.5, marginInlineStart: 2 }}>{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="dash-filter-pills" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {statuses.map(s => {
                  const isActive = statusFilter === s;
                  const count = s === 'all' ? invoices.length : invoices.filter(i => i.status === s).length;
                  return (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s)}
                      style={{
                        background: isActive ? 'rgba(255,255,255,0.06)' : 'transparent',
                        border: `1px solid ${isActive ? 'var(--cp-text-dim)' : 'var(--cp-border)'}`,
                        borderRadius: 4, padding: '3px 8px', cursor: 'pointer',
                        fontSize: 9, fontFamily: 'inherit', letterSpacing: 0.5,
                        color: isActive ? 'var(--cp-text)' : 'var(--cp-text-dim)',
                        transition: 'all 0.15s',
                      }}
                    >
                      {s.toUpperCase()} <span style={{ opacity: 0.5, marginInlineStart: 2 }}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {loadingInvoices ? (
          <div className="empty-state">
            <Spinner />
          </div>
        ) : invoices.length === 0 ? (
          <div className="empty-state">
            <div className="icon">&#9744;</div>
            <div>{t('noInvoices')}</div>
          </div>
        ) : (
          invoices.filter(inv => {
            if (inv.product_name === 'Fee Settlement') return false;
            if (statusFilter === 'attention') {
              if (!['pending', 'detected', 'underpaid'].includes(inv.status)) return false;
            } else if (statusFilter !== 'all' && inv.status !== statusFilter) {
              return false;
            }
            if (typeFilter === 'payments') return !inv.is_event && getInvoiceType(inv, recurringPriceIds) === 'payment';
            if (typeFilter === 'recurring') return getInvoiceType(inv, recurringPriceIds) === 'recurring';
            if (typeFilter === 'tickets') return inv.is_event && !inv.is_luma;
            if (typeFilter === 'luma') return !!inv.is_luma;
            return true;
          }).map((inv) => {
            const priceStr = fiatStr(inv, displayCurrency);
            const isExpanded = expandedInvoice === inv.id;
            const isOverpaid = !inv.is_crosschain && inv.received_zatoshis > inv.price_zatoshis + 1000 && inv.price_zatoshis > 0;
            const invType = getInvoiceType(inv, recurringPriceIds);
            const typeBadge = TYPE_BADGE_STYLE;
            return (
              <div key={inv.id} id={`invoice-${inv.id}`} className="invoice-card" style={{ cursor: 'pointer' }} onClick={() => setExpandedInvoice(isExpanded ? null : inv.id)}>
                <div className="invoice-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                    <span style={{ fontSize: 10, color: 'var(--cp-text-dim)', transition: 'transform 0.15s', transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', display: 'inline-block' }}>▸</span>
                    <span className="invoice-id">{inv.memo_code}</span>
                    {inv.is_crosschain && <span className="status-badge" style={{ color: 'var(--cp-cyan)', border: '1px solid var(--cp-border)', fontSize: 9 }}>{t('crosschain')}</span>}
                    {(() => {
                      const badgeLabel = inv.is_luma ? te('lumaBadge')
                        : inv.is_event ? te('ticketBadge')
                        : invType === 'donation' ? 'DONATION'
                        : invType === 'billing' ? t('platform')
                        : invType === 'recurring' ? t('recurring')
                        : null;
                      return badgeLabel ? (
                        <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: 0.5, color: typeBadge.color, background: typeBadge.bg, padding: '1px 6px', borderRadius: 3 }}>
                          {badgeLabel}
                        </span>
                      ) : null;
                    })()}
                    <span style={{ fontSize: 10, color: 'var(--cp-text-dim)' }}>
                      {new Date(inv.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {isOverpaid && inv.status === 'confirmed' && (
                      <span className="status-badge" style={{ background: 'rgba(249,115,22,0.15)', color: 'var(--cp-orange)', border: '1px solid rgba(249,115,22,0.3)', fontSize: 9 }}>{t('overpaid')}</span>
                    )}
                    <span className={`status-badge status-${inv.status}`}>{inv.status.toUpperCase()}</span>
                  </div>
                </div>
                <div className="invoice-meta" style={{ justifyContent: 'space-between' }}>
                  <span>{inv.product_name || '—'}{inv.price_label ? ` · ${inv.price_label}` : ''}{inv.size ? ` ${inv.size}` : ''}</span>
                  <span><strong>{priceStr}</strong> / {inv.price_zec.toFixed(4)} ZEC</span>
                </div>

                {isExpanded && (
                  <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--cp-border)' }}>
                    <div className="stat-row">
                      <span style={{ color: 'var(--cp-text-muted)' }}>{t('reference')}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {inv.memo_code} <CopyButton text={inv.memo_code} label="" />
                      </span>
                    </div>

                    {inv.received_zatoshis > 0 && (
                      <div className="stat-row">
                        <span style={{ color: isOverpaid ? 'var(--cp-orange)' : 'var(--cp-cyan)' }}>{t('received')}</span>
                        <span style={{ color: isOverpaid ? 'var(--cp-orange)' : 'var(--cp-cyan)', fontWeight: 600 }}>
                          {(inv.received_zatoshis / 1e8).toFixed(8)} ZEC
                        </span>
                      </div>
                    )}
                    <div className="stat-row">
                      <span style={{ color: 'var(--cp-text-muted)' }}>{t('rateAtCreation')}</span>
                      <span>{invoiceRateLabel(inv)}</span>
                    </div>

                    {inv.product_name && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-text-muted)' }}>{inv.is_donation ? t('campaign') : t('product')}</span>
                        <span>{inv.product_name}{inv.size ? ` · ${inv.size}` : ''}</span>
                      </div>
                    )}

                    {inv.price_label && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-text-muted)' }}>{t('ticketTier')}</span>
                        <span>{inv.price_label}</span>
                      </div>
                    )}

                    <div className="section-title" style={{ marginTop: 12 }}>{t('timeline')}</div>
                    <div className="stat-row">
                      <span style={{ color: 'var(--cp-text-muted)' }}>{t('created')}</span>
                      <span style={{ fontSize: 10 }}>{new Date(inv.created_at).toLocaleString()}</span>
                    </div>
                    {inv.detected_at && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-text-muted)' }}>{t('detected')}</span>
                        <span style={{ fontSize: 10 }}>{new Date(inv.detected_at).toLocaleString()}</span>
                      </div>
                    )}
                    {inv.detected_txid && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-text-muted)' }}>{t('txid')}</span>
                        <a
                          href={`${isTestnet ? 'https://testnet.zecblock.com' : 'https://zecblock.com'}/tx/${inv.detected_txid}`}
                          target="_blank" rel="noopener noreferrer"
                          className="text-link"
                          style={{ fontSize: 10, fontFamily: 'var(--font-geist-mono), monospace' }}
                        >
                          {inv.detected_txid.substring(0, 16)}...
                        </a>
                      </div>
                    )}
                    {inv.confirmed_at && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-green)' }}>{t('confirmed')}</span>
                        <span style={{ fontSize: 10 }}>{new Date(inv.confirmed_at).toLocaleString()}</span>
                      </div>
                    )}
                    {inv.refunded_at && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-yellow)' }}>{t('refunded')}</span>
                        <span style={{ fontSize: 10 }}>{new Date(inv.refunded_at).toLocaleString()}</span>
                      </div>
                    )}
                    {!inv.confirmed_at && !inv.refunded_at && (
                      <div className="stat-row">
                        <span style={{ color: 'var(--cp-text-muted)' }}>{t('expires')}</span>
                        <span style={{ fontSize: 10 }}>{new Date(inv.expires_at).toLocaleString()}</span>
                      </div>
                    )}

                    {inv.refund_address && (inv.status === 'confirmed' || inv.status === 'refunded') && (
                      <>
                        <div className="section-title" style={{ marginTop: 12 }}>{t('refundAddress')}</div>
                        <div className="stat-row">
                          <span style={{ fontSize: 9, color: 'var(--cp-yellow)', wordBreak: 'break-all', maxWidth: '80%' }}>
                            {inv.refund_address}
                          </span>
                          <CopyButton text={inv.refund_address} label="" />
                        </div>
                        {inv.status !== 'refunded' && (
                          <div style={{ fontSize: 9, color: 'var(--cp-text-dim)', marginTop: 4 }}>
                            {t('refundInstructions')}
                          </div>
                        )}
                      </>
                    )}

                    {inv.refund_txid && (
                      <>
                        <div className="section-title" style={{ marginTop: 12 }}>{t('refundTxid')}</div>
                        <div className="stat-row">
                          <a
                            href={`${isTestnet ? 'https://testnet.zecblock.com' : 'https://zecblock.com'}/tx/${inv.refund_txid}`}
                            target="_blank" rel="noopener noreferrer"
                            className="text-link"
                            style={{ fontSize: 9, fontFamily: 'var(--font-geist-mono), monospace' }}
                          >
                            {inv.refund_txid.substring(0, 20)}...
                          </a>
                        </div>
                      </>
                    )}

                    <div className="stat-row" style={{ marginTop: 12 }}>
                      <CopyButton text={`${checkoutOrigin}${checkoutPath(inv.id, inv.checkout_token)}`} label={t('paymentLinkLabel')} />
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        {inv.status === 'confirmed' && (
                          <button
                            onClick={() => setRefundingInvoiceId(inv.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--cp-yellow)', cursor: 'pointer', fontSize: 9, letterSpacing: 1, fontFamily: 'inherit', padding: 0, opacity: 0.7 }}
                          >
                            {t('refund')}
                          </button>
                        )}
                        {inv.status === 'pending' && inv.product_name !== 'Fee Settlement' && (
                          <button
                            onClick={() => cancelInvoice(inv.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--cp-red, #ef4444)', cursor: 'pointer', fontSize: 9, letterSpacing: 1, fontFamily: 'inherit', padding: 0, opacity: 0.7 }}
                          >
                            {t('cancelInvoice')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {refundingInvoiceId && (
        <RefundModal
          invoiceId={refundingInvoiceId}
          onClose={() => setRefundingInvoiceId(null)}
          onRefunded={reloadInvoices}
        />
      )}
    </>
  );
});
