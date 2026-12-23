'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { useToast } from '@/contexts/ToastContext';

/** Create an invoice from just an amount. */
export function QuickInvoice({ displayCurrency, onCreated, autoFocus }: {
  displayCurrency: string;
  onCreated: (invoiceId: string) => void;
  autoFocus?: boolean;
}) {
  const t = useTranslations('dashboard.invoices');
  const { showToast } = useToast();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(displayCurrency);
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Math.round(parseFloat(amount) * 100) / 100;
    if (!(value > 0)) {
      showToast(t('toastValidAmount'), true);
      return;
    }
    setCreating(true);
    try {
      const { invoice_id } = await api.createInvoice({ product_name: description.trim() || undefined, amount: value, currency });
      onCreated(invoice_id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('toastFailedCreateLink'), true);
      setCreating(false);
    }
  };

  return (
    <form onSubmit={create} className="stack">
      <div className="form-row">
        <label className="field">
          {t('amountLabel')}
          <input type="number" inputMode="decimal" min="0.01" step="0.01" required autoFocus={autoFocus} value={amount} onChange={e => setAmount(e.target.value)} placeholder="5.00" className="input mono" />
        </label>
        <label className="field">
          {t('currencyLabel')}
          <select value={currency} onChange={e => setCurrency(e.target.value)} className="input">
            {SUPPORTED_CURRENCIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          {t('descLabel')}
          <input type="text" maxLength={200} value={description} onChange={e => setDescription(e.target.value)} placeholder={t('descPlaceholder')} className="input" />
        </label>
      </div>
      <div className="row actions">
        <button type="submit" disabled={creating} className="btn-primary">{creating ? t('creatingLink') : t('createLink')}</button>
      </div>
    </form>
  );
}
