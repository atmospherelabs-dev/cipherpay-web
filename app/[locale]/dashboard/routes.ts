export type Tab = 'overview' | 'products' | 'events' | 'invoices' | 'subscriptions' | 'pos' | 'links' | 'billing' | 'cashOut' | 'apiKeys' | 'webhooks' | 'settings' | 'security' | 'integrations' | 'x402';
export type Section = 'home' | 'payments' | 'sell' | 'developers' | 'settings';

/** Paths below /dashboard. The first tab of a section also answers to the section's own path. */
const PATHS: Record<Tab, string> = {
  overview: '',
  invoices: 'payments',
  links: 'sell/links',
  products: 'sell/products',
  subscriptions: 'sell/subscriptions',
  events: 'sell/events',
  pos: 'sell/pos',
  apiKeys: 'developers/api-keys',
  webhooks: 'developers/webhooks',
  x402: 'developers/agentic',
  settings: 'settings',
  security: 'settings/security',
  integrations: 'settings/integrations',
  billing: 'settings/billing',
  cashOut: 'settings/cash-out',
};

export const SECTIONS: Record<Section, Tab[]> = {
  home: ['overview'],
  payments: ['invoices'],
  sell: ['links', 'products', 'subscriptions', 'events', 'pos'],
  developers: ['apiKeys', 'webhooks', 'x402'],
  settings: ['settings', 'security', 'integrations', 'billing', 'cashOut'],
};

export function tabHref(tab: Tab): string {
  return PATHS[tab] ? `/dashboard/${PATHS[tab]}` : '/dashboard';
}

export function paymentHref(id: string): string {
  return `${tabHref('invoices')}/${encodeURIComponent(id)}`;
}

export function isTab(value: unknown): value is Tab {
  return typeof value === 'string' && Object.hasOwn(PATHS, value);
}

export function sectionOf(tab: Tab): Section {
  return (Object.keys(SECTIONS) as Section[]).find(s => SECTIONS[s].includes(tab))!;
}

export function routeFromSegments(segments: string[]): { tab: Tab; invoiceId?: string } | null {
  if (segments[0] === 'payments' && segments.length === 2) {
    return { tab: 'invoices', invoiceId: segments[1] };
  }
  const path = segments.join('/');
  const tab = (Object.keys(PATHS) as Tab[]).find(key => PATHS[key] === path);
  if (tab) return { tab };
  return segments.length === 1 && Object.hasOwn(SECTIONS, path) && path !== 'home'
    ? { tab: SECTIONS[path as Section][0] }
    : null;
}
