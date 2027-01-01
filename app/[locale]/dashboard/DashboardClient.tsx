'use client';
import { checkoutPath } from '@/lib/checkout-access';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { api, type MerchantInfo, type Product, type Invoice, type BillingSummary, type BillingCycle, type X402Verification, type ZecRates, type EventSummary, type AgentSession } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

import { DashboardNavbar } from './components/DashboardNavbar';
import { FeeNotice } from './components/FeeNotice';
import { Banner } from '@/components/Banner';
import { DashboardSidebar, MobileBar, SectionTabs } from './components/DashboardNav';
import { routeFromSegments, tabHref, type Tab } from './routes';
import { Spinner } from '@/components/Spinner';
import { OverviewTab } from './tabs/OverviewTab';

const loading = () => <div style={{ padding: 48, textAlign: 'center' }}><Spinner size={20} /></div>;
const ProductsTab = dynamic(() => import('./tabs/ProductsTab').then(m => m.ProductsTab), { loading });
const EventsTab = dynamic(() => import('./tabs/EventsTab').then(m => m.EventsTab), { loading });
const POSTab = dynamic(() => import('./tabs/POSTab').then(m => m.POSTab), { loading });
const InvoicesTab = dynamic(() => import('./tabs/InvoicesTab').then(m => m.InvoicesTab), { loading });
const BillingTab = dynamic(() => import('./tabs/BillingTab').then(m => m.BillingTab), { loading });
const SettingsTab = dynamic(() => import('./tabs/SettingsTab').then(m => m.SettingsTab), { loading });
const SecurityTab = dynamic(() => import('./tabs/SecurityTab').then(m => m.SecurityTab), { loading });
const IntegrationsTab = dynamic(() => import('./tabs/IntegrationsTab').then(m => m.IntegrationsTab), { loading });
const ApiKeysTab = dynamic(() => import('./tabs/ApiKeysTab').then(m => m.ApiKeysTab), { loading });
const X402Tab = dynamic(() => import('./tabs/X402Tab').then(m => m.X402Tab), { loading });
const WebhooksTab = dynamic(() => import('./tabs/WebhooksTab').then(m => m.WebhooksTab), { loading });
const PaymentLinksTab = dynamic(() => import('./tabs/PaymentLinksTab').then(m => m.PaymentLinksTab), { loading });
const SubscriptionsTab = dynamic(() => import('./tabs/SubscriptionsTab').then(m => m.SubscriptionsTab), { loading });
const CashOutTab = dynamic(() => import('./tabs/CashOutTab').then(m => m.CashOutTab), { loading });

export type TabAction = 'add-product' | 'create-paylink' | 'create-link' | 'create-donation-link' | 'create-event' | 'import-luma' | null;

export default function DashboardClient({ merchant }: { merchant: MerchantInfo }) {
  const t = useTranslations('dashboard');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { tab, invoiceId } = routeFromSegments(pathname.split('/').filter(Boolean).slice(1)) ?? { tab: 'overview' as Tab };
  const statusFilter = searchParams.get('status') ?? undefined;
  const [tabAction, setTabAction] = useState<TabAction>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const [displayCurrency, setDisplayCurrency] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cp_currency') || 'EUR';
    }
    return 'EUR';
  });
  const [zecRates, setZecRates] = useState<ZecRates | null>(null);

  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [billingHistory, setBillingHistory] = useState<BillingCycle[]>([]);

  const [x402Verifications, setX402Verifications] = useState<X402Verification[]>([]);
  const [loadingX402, setLoadingX402] = useState(true);

  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const { logout, refreshMerchant } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();

  const loadProducts = useCallback(async () => {
    try { setProducts(await api.listProducts()); }
    catch (err) { console.error('Failed to load products', err); }
    setLoadingProducts(false);
  }, []);

  const loadInvoices = useCallback(async () => {
    try { setInvoices(await api.myInvoices()); }
    catch (err) { console.error('Failed to load invoices', err); }
    setLoadingInvoices(false);
  }, []);

  const loadEvents = useCallback(async () => {
    try { setEvents(await api.listEvents()); }
    catch (err) { console.error('Failed to load events', err); }
    setLoadingEvents(false);
  }, []);

  const loadBilling = useCallback(async () => {
    try {
      setBilling(await api.getBilling());
      setBillingHistory(await api.getBillingHistory());
    } catch (err) { console.error('Failed to load billing', err); }
  }, []);

  const loadX402 = useCallback(async () => {
    try {
      const data = await api.x402History();
      setX402Verifications(data.verifications || []);
    } catch (err) { console.error('Failed to load x402', err); }
    setLoadingX402(false);
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const data = await api.sessionHistory();
      setSessions(data.sessions || []);
    } catch (err) { console.error('Failed to load sessions', err); }
    setLoadingSessions(false);
  }, []);

  // Billing drives the alerts and the fee marker, so it loads everywhere.
  useEffect(() => { loadBilling(); }, [loadBilling]);

  // Each section loads what it shows, again on every visit. Earlier data stays on screen meanwhile.
  useEffect(() => {
    const needs: Partial<Record<Tab, (() => void)[]>> = {
      overview: [loadInvoices, loadEvents],
      links: [loadProducts],
      products: [loadProducts],
      subscriptions: [loadProducts],
      pos: [loadProducts],
      events: [loadEvents],
      x402: [loadX402, loadSessions],
    };
    needs[tab]?.forEach(load => load());
    window.scrollTo(0, 0);
  }, [tab, loadProducts, loadEvents, loadInvoices, loadX402, loadSessions]);

  useEffect(() => {
    const fetchRates = () => {
      api.getRates()
        .then(r => setZecRates(r))
        .catch(() => {});
    };
    fetchRates();
    const interval = setInterval(fetchRates, 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (tab !== 'overview' && tab !== 'billing') return;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      void refreshMerchant();
      void loadBilling();
      if (tab === 'overview') void loadInvoices();
    };
    const interval = setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [tab, refreshMerchant, loadBilling, loadInvoices]);

  const handleLogout = async () => { await logout(); router.push('/dashboard/login'); };

  const settleBilling = async () => {
    try {
      const resp = await api.settleBilling();
      showToast(t('toasts.settlementCreated', { amount: resp.outstanding_zec.toFixed(6) }));
      if (resp.invoice_id) {
        window.open(checkoutPath(resp.invoice_id), '_blank');
      }
      loadBilling();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('toasts.failedSettle'), true);
    }
  };

  const checkoutOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const isTestnet = merchant.payment_address.startsWith('utest');

  const navigate = useCallback((target: Tab, action: TabAction = null) => {
    setTabAction(action);
    router.push(tabHref(target));
  }, [router]);
  const clearAction = useCallback(() => setTabAction(null), []);

  // A payment changes both the list and the totals.
  const reloadHome = useCallback(() => {
    void loadInvoices();
    void refreshMerchant();
  }, [loadInvoices, refreshMerchant]);

  return (
    <>
      <DashboardNavbar
        merchant={merchant}
        zecRates={zecRates}
        displayCurrency={displayCurrency}
        onLogout={handleLogout}
      />

      {/* Billing status banners */}
      {billing?.fee_enabled && billing.billing_status === 'suspended' && (
        <Banner
          variant="error"
          title={t('suspended')}
          description={t('suspendedDesc', { amount: billing.outstanding_zec.toFixed(6) })}
          action={
            <button onClick={settleBilling} className="btn" style={{ color: 'var(--cp-red)', borderColor: 'rgba(239,68,68,0.5)' }}>
              {t('payNow')}
            </button>
          }
        />
      )}
      {billing?.fee_enabled && billing.billing_status === 'past_due' && (
        <Banner
          variant="warning"
          title={t('pastDue')}
          description={t('pastDueDesc', { amount: billing.outstanding_zec.toFixed(6) })}
          action={
            <button onClick={settleBilling} className="btn" style={{ color: 'var(--cp-yellow)', borderColor: 'rgba(245,158,11,0.5)' }}>
              {t('payNow')}
            </button>
          }
        />
      )}

      {billing?.fee_enabled && billing.fee_rate > 0 && <FeeNotice rate={billing.fee_rate} />}

      <div className="dash-container">
        <div className="grid-layout">
          <DashboardSidebar
            merchant={merchant}
            tab={tab}
            billing={billing}
            navigate={navigate}
            isNewMerchant={merchant.stats.total_invoices === 0}
          />

          <main>
            <SectionTabs tab={tab} />
            {tab === 'overview' && (
              <OverviewTab
                merchant={merchant}
                invoices={invoices}
                loadingInvoices={loadingInvoices}
                zecRates={zecRates}
                displayCurrency={displayCurrency}
                events={events}
                navigate={navigate}
                reload={reloadHome}
              />
            )}
            {tab === 'products' && (
              <ProductsTab
                products={products}
                loadingProducts={loadingProducts}
                reloadProducts={loadProducts}
                checkoutOrigin={checkoutOrigin}
                displayCurrency={displayCurrency}
                initialAction={tabAction}
                clearAction={clearAction}
              />
            )}
            {tab === 'events' && (
              <EventsTab
                events={events}
                loadingEvents={loadingEvents}
                reloadEvents={loadEvents}
                checkoutOrigin={checkoutOrigin}
                hasLumaKey={merchant?.has_luma_key}
                isTestnet={isTestnet}
                initialAction={tabAction}
                clearAction={clearAction}
              />
            )}
            {tab === 'links' && (
              <PaymentLinksTab
                products={products}
                checkoutOrigin={checkoutOrigin}
                initialAction={tabAction}
                clearAction={clearAction}
              />
            )}
            {tab === 'pos' && (
              <POSTab products={products} loadingProducts={loadingProducts} />
            )}
            {tab === 'subscriptions' && (
              <SubscriptionsTab products={products} />
            )}
            {tab === 'invoices' && (
              <InvoicesTab
                displayCurrency={displayCurrency}
                isTestnet={isTestnet}
                invoiceId={invoiceId}
                initialStatus={statusFilter}
                initialAction={tabAction}
                clearAction={clearAction}
              />
            )}
            {tab === 'billing' && (
              <BillingTab
                billing={billing}
                billingHistory={billingHistory}
                reloadBilling={loadBilling}
                zecRates={zecRates}
                displayCurrency={displayCurrency}
              />
            )}
            {tab === 'settings' && (
              <SettingsTab
                merchant={merchant}
                displayCurrency={displayCurrency}
                setDisplayCurrency={setDisplayCurrency}
                reloadMerchant={refreshMerchant}
              />
            )}
            {tab === 'security' && <SecurityTab merchant={merchant} reloadMerchant={refreshMerchant} />}
            {tab === 'integrations' && <IntegrationsTab merchant={merchant} reloadMerchant={refreshMerchant} />}
            {tab === 'apiKeys' && <ApiKeysTab merchant={merchant} />}
            {tab === 'cashOut' && (
              <CashOutTab />
            )}
            {tab === 'webhooks' && (
              <WebhooksTab merchant={merchant} reloadMerchant={refreshMerchant} />
            )}
            {tab === 'x402' && (
              <X402Tab
                x402Verifications={x402Verifications}
                loadingX402={loadingX402}
                loadX402={loadX402}
                sessions={sessions}
                loadingSessions={loadingSessions}
                loadSessions={loadSessions}
                isTestnet={isTestnet}
              />
            )}
          </main>
        </div>
      </div>
      <MobileBar tab={tab} navigate={navigate} />
    </>
  );
}
