'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { currencySymbol } from '@/lib/currency';
import { cents, money } from './money';

interface TipScreenProps {
  subtotal: number;
  currency: string;
  onDone: (tipAmount: number) => Promise<boolean>;
  onCancel: () => void;
}

const TIP_PRESETS = [10, 15, 20];

export function TipScreen({ subtotal, currency, onDone, onCancel }: TipScreenProps) {
  const t = useTranslations('pos.tip');
  const [selected, setSelected] = useState<number | 'custom' | 'none' | null>(null);
  const [customValue, setCustomValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  const share = (pct: number) => cents(subtotal * pct / 100);
  const tip = typeof selected === 'number' ? share(selected)
    : selected === 'custom' ? Math.max(0, cents(parseFloat(customValue) || 0))
    : 0;

  const handleContinue = async () => {
    setSubmitting(true);
    setFailed(false);
    if (!await onDone(tip)) {
      setFailed(true);
      setSubmitting(false);
    }
  };

  return (
    <div className="pos-center">
      <div className="pos-panel">
        <h1>{t('addTip')}</h1>

        <div className="pos-tips">
          {TIP_PRESETS.map(pct => (
            <button key={pct} aria-pressed={selected === pct} onClick={() => setSelected(pct)}>
              <strong>{pct}%</strong>
              <span className="muted">{money(share(pct), currency)}</span>
            </button>
          ))}
          <button aria-pressed={selected === 'custom'} onClick={() => setSelected('custom')}><strong>{t('custom')}</strong></button>
          <button aria-pressed={selected === 'none'} onClick={() => setSelected('none')}><strong>{t('noTip')}</strong></button>
        </div>

        {selected === 'custom' && (
          <label className="field">
            {t('customLabel', { symbol: currencySymbol(currency) })}
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={customValue} onChange={e => setCustomValue(e.target.value)} placeholder="0.00" autoFocus />
          </label>
        )}

        <dl className="pos-sums">
          <div><dt>{t('subtotal')}</dt><dd>{money(subtotal, currency)}</dd></div>
          {tip > 0 && <div><dt>{t('tip')}</dt><dd>{money(tip, currency)}</dd></div>}
          <div className="pos-total"><dt>{t('total')}</dt><dd>{money(cents(subtotal + tip), currency)}</dd></div>
        </dl>

        {failed && <p className="pos-notice" role="alert">{t('failed')}</p>}

        <button className="btn-primary pos-big" disabled={selected === null || submitting} onClick={handleContinue}>
          {submitting ? t('creating') : t('continue')}
        </button>
        <button className="btn btn-cancel pos-big" disabled={submitting} onClick={onCancel}>{t('cancel')}</button>
      </div>
    </div>
  );
}
