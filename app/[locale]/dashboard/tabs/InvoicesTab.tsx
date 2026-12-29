'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { api, isShort, type Invoice, type InvoiceFilter } from '@/lib/api';
import { fiatStr, invoiceRateLabel } from '@/lib/currency';
import { checkoutPath } from '@/lib/checkout-access';
import { CopyButton } from '@/components/CopyButton';
import { Spinner } from '@/components/Spinner';
import { useToast } from '@/contexts/ToastContext';
import type { TabAction } from '../DashboardClient';
import { paymentHref, tabHref } from '../routes';
import { RefundModal } from '../components/RefundModal';
import { PaymentsTable } from '../components/PaymentsTable';
import { QuickInvoice } from '../components/QuickInvoice';
import { CheckoutLink, PaymentSteps, useLiveInvoice } from '../components/LiveInvoice';
import { Status } from '../components/Status';
import { invoiceKinds, invoiceTitle, isOverpaid, useDates, zec } from '../components/format';
import { Shortfall } from './OverviewTab';

interface InvoicesTabProps {
  displayCurrency: string;
  isTestnet: boolean;
  invoiceId?: string;
  initialStatus?: string;
  initialAction?: TabAction;
  clearAction: () => void;
}

export const InvoicesTab = memo(function InvoicesTab({ invoiceId, ...props }: InvoicesTabProps) {
  return invoiceId ? <Payment key={invoiceId} id={invoiceId} {...props} /> : <Payments key={props.initialStatus} {...props} />;
});

const PAGE = 25;
const STATUSES = ['paid', 'attention', 'pending', 'detected', 'underpaid', 'confirmed', 'expired', 'refunded'];
const TYPES = ['payment', 'donation', 'recurring', 'ticket', 'luma'] as const;
const DAYS = [7, 30, 90, 365];

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? '');
  // A leading formula character would run as a formula in a spreadsheet.
  return `"${(/^\s*[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

async function downloadCsv(filter: InvoiceFilter) {
  const all: Invoice[] = [];
  for (let total = 1; all.length < total;) {
    const page = await api.invoicePage(filter, 100, all.length);
    if (!page.invoices.length) break;
    all.push(...page.invoices);
    total = page.total;
  }
  const rows = [
    ['Reference', 'Item', 'Status', 'Amount', 'Currency', 'Requested (ZEC)', 'Received (ZEC)', 'Rate at creation', 'Rate at confirmation', 'Fiat at confirmation', 'Created', 'Confirmed', 'Refunded', 'Refund TxID', 'TxID'],
    ...all.map(inv => [
      inv.memo_code, inv.product_name, inv.status, (inv.amount ?? inv.price_eur).toFixed(2), inv.amount != null ? inv.currency || 'EUR' : 'EUR',
      (inv.price_zatoshis / 1e8).toFixed(8), (inv.received_zatoshis / 1e8).toFixed(8),
      inv.zec_rate_at_creation?.toFixed(4), inv.confirmed_rate?.toFixed(4), inv.confirmed_fiat_amount?.toFixed(2),
      inv.created_at, inv.confirmed_at, inv.refunded_at, inv.refund_txid, inv.detected_txid,
    ]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `cipherpay-payments-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function Payments({ displayCurrency, initialStatus, initialAction, clearAction }: Omit<InvoicesTabProps, 'invoiceId'>) {
  const t = useTranslations('dashboard.invoices');
  const ts = useTranslations('dashboard.status');
  const { showToast } = useToast();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [days, setDays] = useState('');
  const [filter, setFilter] = useState<InvoiceFilter>({ status: initialStatus ?? '' });
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<{ invoices: Invoice[]; total: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    if (initialAction !== 'create-paylink') return;
    setCreating(true);
    clearAction();
  }, [initialAction, clearAction]);

  const change = useCallback((next: InvoiceFilter) => { setFilter(f => ({ ...f, ...next })); setOffset(0); }, []);

  useEffect(() => {
    if (search === (filter.q ?? '')) return;
    const timer = setTimeout(() => change({ q: search }), 300);
    return () => clearTimeout(timer);
  }, [search, filter.q, change]);

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const result = await api.invoicePage(filter, PAGE, offset);
      if (id === request.current) { setPage(result); setFailed(false); }
    } catch {
      if (id === request.current) setFailed(true);
    }
  }, [filter, offset]);

  // Refresh quietly while the tab is visible, so new payments appear.
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const filtered = !!(filter.status || filter.type || filter.q || filter.from);
  return (
    <div className="stack">
      <div className="page-head">
        <h1>{t('title')}</h1>
        <div className="row">
          {!!page?.total && (
            <button type="button" className="btn" disabled={exporting} onClick={async () => {
              setExporting(true);
              try { await downloadCsv(filter); } catch { showToast(t('exportFailed'), true); }
              setExporting(false);
            }}>{exporting ? t('exporting') : t('exportCsv')}</button>
          )}
          <button type="button" className="btn" aria-expanded={creating} onClick={() => setCreating(!creating)}>{creating ? t('closeForm') : t('newInvoice')}</button>
        </div>
      </div>

      {creating && (
        <div className="card stack">
          <h2>{t('createPaymentLink')}</h2>
          <QuickInvoice autoFocus displayCurrency={displayCurrency} onCreated={id => router.push(paymentHref(id))} />
        </div>
      )}

      <div className="filters">
        <input type="search" className="input" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
        <select className="input" value={filter.status} onChange={e => change({ status: e.target.value })} aria-label={t('status')}>
          <option value="">{t('allStatuses')}</option>
          {STATUSES.map(s => <option key={s} value={s}>{s === 'attention' ? t('attention') : ts(s)}</option>)}
        </select>
        <select className="input" value={filter.type ?? ''} onChange={e => change({ type: e.target.value as InvoiceFilter['type'] })} aria-label={t('type')}>
          <option value="">{t('allTypes')}</option>
          {TYPES.map(k => <option key={k} value={k}>{t(`types.${k}`)}</option>)}
        </select>
        <select className="input" value={days} aria-label={t('date')} onChange={e => {
          setDays(e.target.value);
          change({ from: e.target.value ? new Date(Date.now() - Number(e.target.value) * 86_400_000).toISOString().slice(0, 19) + 'Z' : '' });
        }}>
          <option value="">{t('anyDate')}</option>
          {DAYS.map(d => <option key={d} value={d}>{t('lastDays', { days: d })}</option>)}
        </select>
      </div>

      {failed && <div className="card card-tight row-between" role="alert"><span>{t('loadFailed')}</span><button type="button" className="btn" onClick={load}>{t('tryAgain')}</button></div>}
      {!page ? !failed && <div className="empty-state"><Spinner size={20} /></div>
        : page.invoices.length === 0 ? (
          <div className="card empty-state">
            <h2>{filtered ? t('noMatches') : t('noInvoices')}</h2>
            <p>{filtered ? t('noMatchesHint') : t('noInvoicesHint')}</p>
            {filtered
              ? <button type="button" className="btn" onClick={() => { setSearch(''); setDays(''); setFilter({ status: '' }); setOffset(0); }}>{t('clearFilters')}</button>
              : !creating && <button type="button" className="btn-primary" onClick={() => setCreating(true)}>{t('createLink')}</button>}
          </div>
        ) : (
          <>
            <div className="card table-card"><PaymentsTable invoices={page.invoices} displayCurrency={displayCurrency} /></div>
            <div className="row-between muted">
              <span>{t('range', { from: offset + 1, to: offset + page.invoices.length, total: page.total })}</span>
              {page.total > PAGE && (
                <div className="row">
                  <button type="button" className="btn" disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>{t('previous')}</button>
                  <button type="button" className="btn" disabled={offset + PAGE >= page.total} onClick={() => setOffset(offset + PAGE)}>{t('next')}</button>
                </div>
              )}
            </div>
          </>
        )}
    </div>
  );
}

function Payment({ id, displayCurrency, isTestnet }: Omit<InvoicesTabProps, 'invoiceId'> & { id: string }) {
  const t = useTranslations('dashboard.invoices');
  const [invoice, setInvoice] = useState<Invoice | null | undefined>();
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try { setInvoice(await api.myInvoice(id)); setFailed(false); } catch { setFailed(true); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="stack">
      <div><Link href={tabHref('invoices')} className="link">← {t('title')}</Link></div>
      {invoice ? <PaymentDetail invoice={invoice} reload={load} displayCurrency={displayCurrency} isTestnet={isTestnet} />
        : failed ? <div className="card card-tight row-between" role="alert"><span>{t('loadFailed')}</span><button type="button" className="btn" onClick={load}>{t('tryAgain')}</button></div>
        : invoice === null ? <div className="card empty-state"><h2>{t('notFound')}</h2><p>{t('notFoundHint')}</p></div>
        : <div className="empty-state"><Spinner size={20} /></div>}
    </div>
  );
}

function TxLink({ txid, isTestnet }: { txid: string; isTestnet: boolean }) {
  return (
    <span className="row" style={{ gap: 8 }}>
      <a className="link mono" href={`https://${isTestnet ? 'testnet.' : ''}zecblock.com/tx/${txid}`} target="_blank" rel="noopener noreferrer">{txid.slice(0, 10)}…{txid.slice(-6)}</a>
      <CopyButton text={txid} label="" />
    </span>
  );
}

function PaymentDetail({ invoice, reload, displayCurrency, isTestnet }: { invoice: Invoice; reload: () => void; displayCurrency: string; isTestnet: boolean }) {
  const t = useTranslations('dashboard.invoices');
  const { showToast } = useToast();
  const { dateTime } = useDates();
  const [refunding, setRefunding] = useState(false);
  const inv = useLiveInvoice(invoice, reload);
  const waiting = inv.status === 'draft' || inv.status === 'pending' || inv.status === 'underpaid';
  const overpaid = isOverpaid(inv);
  const settlement = inv.product_name === 'Fee Settlement';
  const kinds = [...invoiceKinds(inv, t), settlement && t('platform')].filter(Boolean);

  const cancel = async () => {
    if (!confirm(t('confirmCancel'))) return;
    try { await api.cancelInvoice(inv.id); showToast(t('toastCancelled')); } catch { showToast(t('toastFailedCancel'), true); }
    reload();
  };

  const timeline = [
    [inv.created_at, t('timelineCreated')],
    [inv.detected_at, t('timelineDetected')],
    [inv.confirmed_at, t('timelineConfirmed')],
    [inv.refunded_at, t('timelineRefunded')],
    [!inv.confirmed_at && !inv.refunded_at && inv.status !== 'detected' ? inv.cancelled_at || inv.expires_at : null, inv.cancelled_at ? t('timelineCancelled') : inv.status === 'expired' ? t('timelineExpired') : t('timelineExpires')],
  ].filter((e): e is [string, string] => !!e[0]);

  return (
    <>
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div><h1 className="amount">{fiatStr(inv, displayCurrency)}</h1><div className="muted">{[invoiceTitle(inv), ...kinds].join(' · ')}</div></div>
        <Status status={inv.status} />
      </div>

      {(waiting || inv.status === 'detected') && (
        <div className="card stack">
          <PaymentSteps status={inv.status} />
          {waiting && <CheckoutLink invoice={invoice} />}
        </div>
      )}
      {!!inv.late_zatoshis && <div className="card stack-s"><h2>{t('lateTitle')}</h2><p className="muted">{t('lateHint', { amount: `\u2066${zec(inv.late_zatoshis)}\u2069` })}</p></div>}
      {isShort(inv) && <div className="card stack-s"><h2>{t('partialTitle')}</h2><p className="muted">{t('partialHint')}</p><Shortfall invoice={inv} /></div>}

      <div className="card">
        <dl className="details">
          {!isShort(inv) && <>
            <dt>{t('requested')}</dt><dd className="mono">{zec(inv.price_zatoshis)}</dd>
            <dt>{t('received')}</dt><dd className="mono">{zec(inv.received_zatoshis)}{overpaid && <> <Status status="overpaid" /></>}</dd>
          </>}
          <dt>{t('rateAtCreation')}</dt><dd className="mono">{invoiceRateLabel(inv)}</dd>
          <dt>{t('reference')}</dt><dd className="row mono" style={{ gap: 8 }}>{inv.memo_code}<CopyButton text={inv.memo_code} label="" /></dd>
          {inv.external_reference && <><dt>{t('orderNumber')}</dt><dd className="mono" style={{ overflowWrap: 'anywhere' }}>{inv.external_reference}</dd></>}
          {inv.detected_txid && <><dt>{t('transaction')}</dt><dd><TxLink txid={inv.detected_txid} isTestnet={isTestnet} /></dd></>}
          {inv.refund_txid && <><dt>{t('refundTxid')}</dt><dd><TxLink txid={inv.refund_txid} isTestnet={isTestnet} /></dd></>}
        </dl>
      </div>

      <div className="card stack-s">
        <h2>{t('timeline')}</h2>
        <dl className="details">
          {timeline.map(([at, label]) => <div key={label} style={{ display: 'contents' }}><dt>{dateTime(at)}</dt><dd>{label}</dd></div>)}
        </dl>
      </div>

      {inv.refund_address && ['confirmed', 'refunded'].includes(inv.status) && (
        <div className="card stack-s">
          <h2>{t('refundAddress')}</h2>
          {inv.status !== 'refunded' && <p className="muted">{t('refundInstructions')}</p>}
          <div className="copy-box">{inv.refund_address}</div>
          <div><CopyButton text={inv.refund_address} label={t('copyAddress')} /></div>
        </div>
      )}

      <div className="row actions">
        {!waiting && <button type="button" className="btn" onClick={async () => { await navigator.clipboard.writeText(`${window.location.origin}${checkoutPath(inv.id, invoice.checkout_token)}`); showToast(t('linkCopied')); }}>{t('copyCheckout')}</button>}
        {inv.status === 'confirmed' && !settlement && <button type="button" className="btn" onClick={() => setRefunding(true)}>{t('recordRefund')}</button>}
        {inv.status === 'pending' && !settlement && <button type="button" className="btn btn-danger" onClick={cancel}>{t('cancelInvoice')}</button>}
      </div>
      {refunding && <RefundModal invoiceId={inv.id} onClose={() => setRefunding(false)} onRefunded={reload} />}
    </>
  );
}
