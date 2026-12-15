'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { Logo } from '@/components/Logo';
import { SmartCTA } from '@/components/SmartCTA';
import { CustomKeypad } from '../pos/CustomKeypad';
import styles from './demo.module.css';

type PracticeSale = {
  amount: number;
  currency: string;
  note: string;
  step: 'preview' | 'detected' | 'confirmed';
};

// No invoice API, payment address, scannable code, or real receipt in practice mode.
export default function RegisterDemo() {
  const [sale, setSale] = useState<PracticeSale | null>(null);
  const t = useTranslations('pos.demo');
  const locale = useLocale();
  const router = useRouter();
  const formatted = sale && new Intl.NumberFormat(locale, {
    style: 'currency', currency: sale.currency, currencyDisplay: 'code', minimumFractionDigits: 2,
  }).format(sale.amount);

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/"><Logo /></Link>
        <SmartCTA className="btn">{t('start')}</SmartCTA>
      </header>
      <div className={styles.register}>
        <div className={styles.banner}>{t('banner')}</div>
        {!sale ? (
          <CustomKeypad
            practice
            onBack={() => router.push('/')}
            onSubmit={(amount, currency, note) => setSale({ amount, currency, note, step: 'preview' })}
          />
        ) : (
          <section className={styles.sale} aria-live="polite">
            <ol className={styles.steps}>
              {(['preview', 'detected', 'confirmed'] as const).map(step =>
                <li key={step} aria-current={sale.step === step ? 'step' : undefined}>{t(step)}</li>
              )}
            </ol>
            <div className={styles.amount}><bdi>{formatted}</bdi></div>
            {sale.note && <bdi>{sale.note}</bdi>}
            <p>{t(sale.step + 'Help')}</p>
            {sale.step !== 'confirmed' && (
              <button className="pos-checkout-btn" onClick={() =>
                setSale({ ...sale, step: sale.step === 'preview' ? 'detected' : 'confirmed' })
              }>
                {sale.step === 'preview' ? t('simulate') : t('confirm')}
              </button>
            )}
            <button className={styles.reset} onClick={() => setSale(null)}>{t('reset')}</button>
          </section>
        )}
      </div>
    </main>
  );
}
