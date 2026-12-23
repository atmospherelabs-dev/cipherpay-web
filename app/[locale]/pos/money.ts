import type { Price, Product } from '@/lib/api';
import { currencySymbol } from '@/lib/currency';

/** An amount with its symbol, isolated so it keeps its order inside right-to-left text. */
export const money = (amount: number, currency: string) => `\u2066${currencySymbol(currency)}${amount.toFixed(2)}\u2069`;

export const cents = (amount: number) => Math.round(amount * 100) / 100;

/** What a product costs at the counter: its default price, or its price in `currency` once a sale has one. */
export function counterPrice(product: Product, currency?: string): Price | null {
  const prices = (product.prices || []).filter(p => p.active === 1 && p.price_type !== 'recurring');
  const usual = prices.find(p => p.id === product.default_price_id) ?? prices[0] ?? null;
  if (!currency || usual?.currency === currency) return usual;
  return prices.find(p => p.currency === currency) ?? null;
}
