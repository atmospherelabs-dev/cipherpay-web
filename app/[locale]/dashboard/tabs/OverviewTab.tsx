'use client';

import { memo, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { isShort, needsAttention, type EventSummary, type Invoice, type MerchantInfo, type ZecRates } from '@/lib/api';
import { supportsWebAuthn } from '@/contexts/AuthContext';
import { Spinner } from '@/components/Spinner';
import type { TabAction } from '../DashboardClient';
import { paymentHref, tabHref, type Tab } from '../routes';
import { PaymentsTable } from '../components/PaymentsTable';
import { QuickInvoice } from '../components/QuickInvoice';
import { CheckoutLink, InvoiceSummary, PaymentSteps, useLiveInvoice } from '../components/LiveInvoice';
import { Status } from '../components/Status';
import { approxFiat, invoiceTitle, useDates, zec } from '../components/format';

interface OverviewTabProps {
  merchant: MerchantInfo;
  invoices: Invoice[];
  loadingInvoices: boolean;
  zecRates: ZecRates | null;
  displayCurrency: string;
  events: EventSummary[];
  navigate: (tab: Tab, action?: TabAction) => void;
  reload: () => void;
}

const HOUR = 3_600_000;
const SEEN_KEY = 'cp_first_payment_seen';
const within = (iso: string | null, ms: number) => !!iso && Date.now() - new Date(iso).getTime() < ms;

export const OverviewTab = memo(function OverviewTab(props: OverviewTabProps) {
  const { merchant, invoices, loadingInvoices, displayCurrency, navigate, reload } = props;
  const paid = merchant.stats.paid ?? merchant.stats.confirmed;
  const [following, setFollowing] = useState<string | null>(null);
  const [seen, setSeen] = useState(() => localStorage.getItem(SEEN_KEY) === merchant.id);

  const own = invoices.filter(inv => inv.product_name !== 'Fee Settlement');
  // Until the first payment, Home is about the newest invoice that is still worth
  // acting on. Once it is paid, it stays for a day or until dismissed.
  const candidate = paid === 0
    ? own.find(inv => inv.status !== 'expired' || inv.received_zatoshis > 0 || within(inv.expires_at, HOUR))
    : paid === 1 && !seen ? own.find(inv => inv.status === 'confirmed' && within(inv.confirmed_at, 24 * HOUR)) : undefined;
  const candidateId = candidate?.id;
  useEffect(() => { if (candidateId) setFollowing(id => id ?? candidateId); }, [candidateId]);
  const current = own.find(inv => inv.id === (following ?? candidateId));

  const finish = () => {
    localStorage.setItem(SEEN_KEY, merchant.id);
    setSeen(true);
    setFollowing(null);
  };

  if (loadingInvoices && !invoices.length) {
    return <div className="empty-state"><Spinner size={20} /></div>;
  }
  if (current && !seen) {
    return <FirstPayment key={current.id} invoice={current} merchant={merchant} displayCurrency={displayCurrency} navigate={navigate} reload={reload} finish={finish} restart={() => setFollowing('new')} />;
  }
  if (paid === 0) {
    return <Start displayCurrency={displayCurrency} navigate={navigate} onCreated={id => { setFollowing(id); reload(); }} />;
  }
  return <Home {...props} own={own} paid={paid} />;
});

function Start({ displayCurrency, navigate, onCreated }: {
  displayCurrency: string;
  navigate: OverviewTabProps['navigate'];
  onCreated: (id: string) => void;
}) {
  const t = useTranslations('dashboard.first');
  return (
    <div className="stack">
      <div className="page-head"><div><h1>{t('title')}</h1><p>{t('intro')}</p></div></div>
      <div className="card stack">
        <QuickInvoice displayCurrency={displayCurrency} onCreated={onCreated} />
        <p className="muted">{t('selfPay')}</p>
      </div>
      <div className="row muted" style={{ gap: '8px 24px' }}>
        <span>{t('later')} <button type="button" className="link" onClick={() => navigate('links', 'create-link')}>{t('createLink')}</button></span>
        <span>{t('usingApi')} <Link className="link" href={tabHref('apiKeys')}>{t('developerSetup')}</Link></span>
      </div>
    </div>
  );
}

function FirstPayment({ invoice, merchant, displayCurrency, navigate, reload, finish, restart }: {
  invoice: Invoice;
  merchant: MerchantInfo;
  displayCurrency: string;
  navigate: OverviewTabProps['navigate'];
  reload: () => void;
  finish: () => void;
  restart: () => void;
}) {
  const t = useTranslations('dashboard.first');
  const live = useLiveInvoice(invoice, reload);
  const partial = isShort(live);

  if (live.status === 'confirmed' || live.status === 'refunded') {
    return (
      <div className="stack" role="status">
        <div className="card card-good stack">
          <div className="row" style={{ gap: 16, flexWrap: 'nowrap' }}>
            <div className="tick">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
            </div>
            <div><h1>{t('paidTitle')}</h1><p className="muted">{t('paidIntro')}</p></div>
          </div>
          <InvoiceSummary invoice={live} displayCurrency={displayCurrency} />
          <PaymentSteps status="confirmed" />
          <div className="row actions">
            <Link href={paymentHref(live.id)} className="btn-primary" onClick={finish}>{t('viewPayment')}</Link>
            <button type="button" className="btn" onClick={() => { finish(); navigate('invoices', 'create-paylink'); }}>{t('another')}</button>
            <button type="button" className="btn" onClick={finish}>{t('goHome')}</button>
          </div>
        </div>
        <h2>{t('nextSteps')}</h2>
        <Suggestions merchant={merchant} navigate={navigate} withLink />
      </div>
    );
  }

  const state = partial ? (live.status === 'expired' ? 'partial' : 'underpaid')
    : live.status === 'expired' ? 'expired'
    : live.status === 'detected' ? 'detected' : 'waiting';
  return (
    <div className="stack">
      <div className="page-head" role="status"><div><h1>{t(`${state}Title`)}</h1><p>{t(`${state}Intro`)}</p></div></div>
      <div className="card stack">
        <InvoiceSummary invoice={live} displayCurrency={displayCurrency} />
        {(state === 'waiting' || state === 'detected') && <PaymentSteps status={live.status} />}
        {state === 'waiting' && <CheckoutLink invoice={invoice} />}
        {state === 'detected' && <p className="muted">{t('waitForConfirmed')}</p>}
        {partial && (
          <>
            <Shortfall invoice={live} />
            <div className="row actions"><Link href={paymentHref(live.id)} className="btn-primary">{t('review')}</Link></div>
          </>
        )}
        {state === 'expired' && (
          <>
            <div className="row actions"><button type="button" className="btn-primary" onClick={restart}>{t('newInvoice')}</button></div>
            <p className="muted">{t('later')} <button type="button" className="link" onClick={() => navigate('links', 'create-link')}>{t('createLink')}</button></p>
          </>
        )}
      </div>
    </div>
  );
}

export function Shortfall({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('dashboard.invoices');
  return (
    <dl className="details">
      <dt>{t('requested')}</dt><dd className="mono">{zec(invoice.price_zatoshis)}</dd>
      <dt>{t('received')}</dt><dd className="mono">{zec(invoice.received_zatoshis)}</dd>
      <dt>{t('missing')}</dt><dd className="mono">{zec(Math.max(0, invoice.price_zatoshis - invoice.received_zatoshis))}</dd>
    </dl>
  );
}

function Home({ merchant, zecRates, displayCurrency, events, navigate, own, paid }: OverviewTabProps & { own: Invoice[]; paid: number }) {
  const t = useTranslations('dashboard.overview');
  const { date } = useDates();
  const { stats } = merchant;
  const received = stats.received_zatoshis ?? Math.round(stats.total_zec * 1e8);
  const fiat = approxFiat(received, zecRates, displayCurrency);
  const attention = own.filter(inv => needsAttention(inv) && within(inv.created_at, 30 * 24 * HOUR));
  const attentionCount = stats.needs_attention ?? attention.length;
  const upcoming = events
    .filter(e => e.status === 'active' && e.event_date && new Date(e.event_date).getTime() > Date.now() - 24 * HOUR)
    .sort((a, b) => a.event_date!.localeCompare(b.event_date!))
    .slice(0, 3);

  return (
    <div className="stack">
      <div className="page-head"><div><h1>{t('title')}</h1>{merchant.name && <p>{merchant.name}</p>}</div></div>

      <div className="stats">
        <div className="card stat">
          <div className="muted">{t('received')}</div>
          <div className="stat-value">{zec(received)}</div>
          <small>{fiat && `${t('about', { amount: fiat })} · `}{t('notBalance')}</small>
        </div>
        <Link href={`${tabHref('invoices')}?status=paid`} className="card stat">
          <div className="muted">{t('paid')}</div>
          <div className="stat-value">{paid}</div>
          {!!stats.payment_methods?.crosschain && <small>{t('crosschainCount', { count: stats.payment_methods.crosschain })}</small>}
        </Link>
        <Link href={`${tabHref('invoices')}?status=attention`} className="card stat">
          <div className="muted">{t('needsAttention')}</div>
          <div className="stat-value" style={attentionCount ? { color: 'var(--cp-warm)' } : undefined}>{attentionCount}</div>
        </Link>
      </div>

      {attention.slice(0, 3).map(inv => (
        <div key={inv.id} className="card card-tight row-between">
          <div className="row">
            <Status status={isShort(inv) ? 'underpaid' : inv.status} />
            <span>{t.rich('partial', {
              item: invoiceTitle(inv), received: zec(inv.received_zatoshis + (inv.late_zatoshis ?? 0)).replace(' ZEC', ''), requested: zec(inv.price_zatoshis),
              m: chunks => <span className="mono">{chunks}</span>,
            })}</span>
          </div>
          <Link href={paymentHref(inv.id)} className="link">{t('review')}</Link>
        </div>
      ))}

      <div className="card table-card" style={{ paddingTop: 16 }}>
        <div className="row-between" style={{ padding: '0 12px 8px' }}>
          <h2>{t('recent')}</h2>
          <Link href={tabHref('invoices')} className="link">{t('viewAll')}</Link>
        </div>
        <PaymentsTable invoices={own.slice(0, 5)} displayCurrency={displayCurrency} />
      </div>

      {upcoming.length > 0 && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h2>{t('upcomingEvents')}</h2>
            <Link href={tabHref('events')} className="link">{t('viewAll')}</Link>
          </div>
          <ul className="items">
            {upcoming.map(ev => (
              <li key={ev.id}>
                <div>{ev.title}<div className="muted">{[date(ev.event_date!), ev.event_location].filter(Boolean).join(' · ')}</div></div>
                <span className="muted">{ev.total_capacity != null ? `${ev.sold_count} / ${ev.total_capacity}` : ev.sold_count} {t('soldLabel')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Suggestions merchant={merchant} navigate={navigate} dismissible />
    </div>
  );
}

/** What is still worth setting up. Everything here is optional. */
function Suggestions({ merchant, navigate, withLink, dismissible }: {
  merchant: MerchantInfo;
  navigate: OverviewTabProps['navigate'];
  withLink?: boolean;
  dismissible?: boolean;
}) {
  const t = useTranslations('dashboard.suggest');
  const key = `cp_suggest_dismissed_${merchant.id}`;
  const [dismissed, setDismissed] = useState<string[]>(() => (localStorage.getItem(key) ?? '').split(','));
  const all: { id: string; show: boolean; go: () => void }[] = [
    { id: 'passkey', show: !merchant.has_passkeys && supportsWebAuthn(), go: () => navigate('security') },
    { id: 'link', show: !!withLink, go: () => navigate('links', 'create-link') },
    { id: 'email', show: !merchant.has_recovery_email, go: () => navigate('settings') },
    { id: 'name', show: !merchant.name, go: () => navigate('settings') },
    { id: 'zecmap', show: !withLink && !!merchant.name, go: () => { window.open('https://zecmap.com/', '_blank', 'noopener'); } },
  ];
  return (
    <div className="stack-s">
      {all.filter(s => s.show && !(dismissible && dismissed.includes(s.id))).slice(0, withLink ? 3 : 2).map(s => (
        <div key={s.id} className="card card-tight row-between">
          <div className="grow" style={{ minWidth: 200 }}><strong style={{ fontWeight: 600 }}>{t(`${s.id}.title`)}</strong><div className="muted">{t(`${s.id}.text`)}</div></div>
          <div className="row">
            {dismissible && (
              <button type="button" className="btn btn-cancel" onClick={() => {
                const next = [...dismissed, s.id];
                localStorage.setItem(key, next.join(','));
                setDismissed(next);
              }}>{t('notNow')}</button>
            )}
            <button type="button" className="btn" onClick={s.go}>{t(`${s.id}.action`)}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
