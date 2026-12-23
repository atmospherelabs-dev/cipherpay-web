'use client';

import { memo, useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { tabHref } from '../routes';

export const POSTab = memo(function POSTab({ products, loadingProducts }: { products: { id: string; active?: number }[]; loadingProducts: boolean }) {
  const t = useTranslations('dashboard.pos');
  const [hasPin, setHasPin] = useState<boolean | null>(null);

  useEffect(() => {
    api.hasPosPin().then(r => setHasPin(r.has_pin)).catch(() => {});
  }, []);

  const count = products.filter(p => p.active === 1).length;
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>{t('title')}</h1><p>{t('launcherDesc')}</p></div>
        <a href="/pos" target="_blank" rel="noopener noreferrer" className="btn-primary">{t('openPos')}</a>
      </div>
      <section className="card stack-s">
        <h2>{t('before')}</h2>
        <ul className="items">
          <li>
            <div>{t('productsTitle')}<div className="muted">{loadingProducts ? '…' : count > 0 ? t('productCount', { count }) : t('noProducts')}</div></div>
            <Link href={tabHref('products')} className="btn">{t('manageProducts')}</Link>
          </li>
          <li>
            <div>{t('pinTitle')}<div className="muted">{hasPin === null ? '…' : hasPin ? t('pinSet') : t('pinNotSet')}</div></div>
            <Link href={tabHref('security')} className="btn">{hasPin ? t('changePin') : t('setupPin')}</Link>
          </li>
        </ul>
      </section>
    </div>
  );
});
