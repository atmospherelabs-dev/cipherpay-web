import { useLocale } from 'next-intl';
import type { Invoice, ZecRates } from '@/lib/api';
import { currencySymbol, zecToFiat } from '@/lib/currency';

/** Exact ZEC from integer zatoshis. */
export function zec(zatoshis: number): string {
  return `${(zatoshis / 1e8).toFixed(8)} ZEC`;
}

export function approxFiat(zatoshis: number, rates: ZecRates | null, currency: string): string | null {
  const value = zecToFiat(zatoshis / 1e8, rates, currency);
  return value === null ? null : `${currencySymbol(currency)}${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function invoiceTitle(inv: Invoice): string {
  return [inv.product_name, inv.price_label, inv.size].filter(Boolean).join(' · ') || inv.memo_code;
}

export function useDates() {
  const locale = useLocale();
  return {
    date: (iso: string) => new Date(iso).toLocaleDateString(locale, { dateStyle: 'medium' }),
    dateTime: (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }),
  };
}
