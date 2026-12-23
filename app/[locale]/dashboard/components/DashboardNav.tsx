'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { CopyButton } from '@/components/CopyButton';
import type { MerchantInfo, BillingSummary } from '@/lib/api';
import type { TabAction } from '../DashboardClient';
import { SECTIONS, sectionOf, tabHref, type Section, type Tab } from '../routes';
import { NavMenu, type NavMenuItem } from './NavMenu';

type Navigate = (tab: Tab, action?: TabAction) => void;

const ICONS: Record<Section | 'create' | 'more', string> = {
  home: 'M3 11l9-8 9 8M5 9.5V20h5v-6h4v6h5V9.5',
  payments: 'M4 6h16M4 12h16M4 18h10',
  sell: 'M4 8h16l-1.5 12h-13zM8 8a4 4 0 0 1 8 0',
  developers: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  create: 'M12 5v14M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function useCreateItems(navigate: Navigate): NavMenuItem[] {
  const t = useTranslations('dashboard.nav');
  return [
    { label: t('createInvoice'), onSelect: () => navigate('invoices', 'create-paylink') },
    { label: t('createLink'), onSelect: () => navigate('links', 'create-link') },
    { label: t('createDonation'), onSelect: () => navigate('links', 'create-donation-link') },
    { label: t('createProduct'), onSelect: () => navigate('products', 'add-product') },
    { label: t('createEvent'), onSelect: () => navigate('events', 'create-event') },
  ];
}

export const DashboardSidebar = memo(function DashboardSidebar({ merchant, tab, billing, isNewMerchant, navigate }: {
  merchant: MerchantInfo;
  tab: Tab;
  billing: BillingSummary | null;
  isNewMerchant: boolean;
  navigate: Navigate;
}) {
  const t = useTranslations('dashboard.nav');
  const ts = useTranslations('dashboard.sidebar');
  const createItems = useCreateItems(navigate);
  const owesFees = !!billing?.fee_enabled && billing.outstanding_zec > 0.00001;

  return (
    <div className="dash-sidebar">
      <div className="dash-identity">
        <div className="dash-identity-name">{merchant.name || ts('merchant')}</div>
        <div className="dash-identity-id">
          <span>{merchant.id.substring(0, 8)}…</span>
          <CopyButton text={merchant.id} label="" />
        </div>
      </div>

      <NavMenu title={t('create')} items={createItems} className="btn-primary dash-create">
        + {t('create')}
      </NavMenu>

      <nav className="dash-nav" aria-label={t('main')}>
        {(Object.keys(SECTIONS) as Section[]).map(section => (
          <Link
            key={section}
            href={tabHref(SECTIONS[section][0])}
            className="dash-nav-link"
            aria-current={sectionOf(tab) === section ? 'page' : undefined}
          >
            <Icon name={section} />
            {t(section)}
            {section === 'settings' && owesFees && (
              <span
                className="dash-nav-dot"
                role="img"
                aria-label={t('feesDue')}
                style={{ background: billing.billing_status === 'active' ? 'var(--cp-yellow)' : 'var(--cp-red)' }}
              />
            )}
          </Link>
        ))}
      </nav>

      <div className="dash-nav-external">
        <a href="/pos" target="_blank" rel="noopener noreferrer">{t('openPos')} ↗</a>
        <Link href={isNewMerchant ? '/docs/quickstart' : '/docs'} target="_blank" rel="noopener noreferrer">{t('docs')} ↗</Link>
      </div>
    </div>
  );
});

/** Tabs within the current section. */
export function SectionTabs({ tab }: { tab: Tab }) {
  const t = useTranslations('dashboard.nav');
  const section = sectionOf(tab);
  if (SECTIONS[section].length < 2) return null;
  return (
    <nav className="dash-tabs" aria-label={t(section)}>
      {SECTIONS[section].map(key => (
        <Link key={key} href={tabHref(key)} className="dash-tab" aria-current={key === tab ? 'page' : undefined}>
          {t(`tabs.${key}`)}
        </Link>
      ))}
    </nav>
  );
}

export function MobileBar({ tab, navigate }: { tab: Tab; navigate: Navigate }) {
  const t = useTranslations('dashboard.nav');
  const createItems = useCreateItems(navigate);
  const section = sectionOf(tab);
  const link = (key: 'home' | 'payments' | 'sell') => (
    <Link href={tabHref(SECTIONS[key][0])} className="dash-bar-item" aria-current={section === key ? 'page' : undefined}>
      <Icon name={key} />{t(key)}
    </Link>
  );
  const moreItems: NavMenuItem[] = [
    { label: t('developers'), onSelect: () => navigate('webhooks') },
    { label: t('settings'), onSelect: () => navigate('settings') },
    { label: t('tabs.billing'), onSelect: () => navigate('billing') },
    { label: t('tabs.cashOut'), onSelect: () => navigate('cashOut') },
    { label: t('openPos'), onSelect: () => { window.open('/pos', '_blank', 'noopener'); } },
  ];
  return (
    <nav className="dash-bar" aria-label={t('main')}>
      {link('home')}
      {link('payments')}
      <NavMenu title={t('create')} items={createItems} className="dash-bar-item dash-bar-create">
        <Icon name="create" />{t('create')}
      </NavMenu>
      {link('sell')}
      <NavMenu
        title={t('more')}
        items={moreItems}
        className={`dash-bar-item${section === 'developers' || section === 'settings' ? ' active' : ''}`}
      >
        <Icon name="more" />{t('more')}
      </NavMenu>
    </nav>
  );
}
