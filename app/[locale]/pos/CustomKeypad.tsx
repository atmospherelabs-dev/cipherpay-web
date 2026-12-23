'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { currencySymbol, SUPPORTED_CURRENCIES } from '@/lib/currency';
import { money } from './money';
import { Pad } from './Pad';

interface CustomKeypadProps {
  currency: string;
  /** A sale is open: the amount joins it, in its currency. */
  adding: boolean;
  onSubmit: (amount: number, currency: string, note: string) => void;
  onBack: () => void;
}

export function CustomKeypad({ currency: initialCurrency, adding, onSubmit, onBack }: CustomKeypadProps) {
  const t = useTranslations('pos.keypad');
  const [display, setDisplay] = useState('0');
  const [currency, setCurrency] = useState(initialCurrency);
  const [note, setNote] = useState('');
  const amount = parseFloat(display) || 0;

  const handleKey = (d: string) => setDisplay(prev => {
    const [whole, decimals] = prev.split('.');
    if (d === '.') return decimals === undefined ? `${prev}.` : prev;
    if (decimals !== undefined) return decimals.length < 2 ? prev + d : prev;
    if (whole === '0') return d;
    return whole.length < 8 ? prev + d : prev;
  });

  return (
    <div className="pos-center">
      <form className="pos-panel" onSubmit={e => { e.preventDefault(); if (amount > 0) onSubmit(amount, currency, note); }}>
        <div className="pos-panel-head">
          <button type="button" className="btn pos-back" onClick={onBack} aria-label={t('back')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <h1>{t('title')}</h1>
        </div>

        <output className="pos-amount" dir="ltr"><span className="muted">{currencySymbol(currency)}</span>{display}</output>

        <div className="pos-keypad-fields">
          <input
            type="text"
            className="input"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={t('notePlaceholder')}
            aria-label={t('notePlaceholder')}
            maxLength={100}
          />
          <select className="input" value={currency} onChange={e => setCurrency(e.target.value)} disabled={adding} aria-label={t('currency')}>
            {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <Pad keys={['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0']} onKey={handleKey} onBack={() => setDisplay(prev => prev.slice(0, -1) || '0')} backLabel={t('delete')} />

        <button className="btn-primary pos-big" disabled={amount <= 0}>
          {t(adding ? 'add' : 'charge', { amount: money(amount, currency) })}
        </button>
      </form>
    </div>
  );
}
