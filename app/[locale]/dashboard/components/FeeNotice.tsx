'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Banner } from '@/components/Banner';

/** Day the fee moved from checkout to the merchant's bill. */
const STARTS = '2027-01-01';
const SHOWN_AFTER_START_MS = 30 * 86_400_000;
const DISMISSED_KEY = `cp-fee-notice-${STARTS}`;

export function FeeNotice({ rate }: { rate: number }) {
  const t = useTranslations('dashboard.feeNotice');
  const locale = useLocale();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Date.now() > Date.parse(STARTS) + SHOWN_AFTER_START_MS) return;
    try {
      if (localStorage.getItem(DISMISSED_KEY)) return;
    } catch { /* Storage is blocked: show it every time. */ }
    setVisible(true);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(DISMISSED_KEY, '1'); } catch { /* Nothing to remember it in. */ }
  };
  // The date has no time, so it must not move a day in western time zones.
  const date = new Date(STARTS).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });

  return (
    <Banner
      variant="info"
      title={t('title', { date })}
      description={t('description', { rate: `${Number((rate * 100).toFixed(2))}%` })}
      action={<button type="button" onClick={dismiss} className="btn">{t('dismiss')}</button>}
    />
  );
}
