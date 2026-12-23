'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

const OPTIONS = [
  { id: 'zipher', url: 'https://zipher.to' },
  { id: 'loofta', url: 'https://swap.loofta.xyz' },
  { id: 'peer', url: 'https://peer.xyz' },
] as const;

export const CashOutTab = memo(function CashOutTab() {
  const t = useTranslations('dashboard.cashOut');
  return (
    <div className="stack">
      <div className="page-head"><div><h1>{t('title')}</h1><p>{t('intro')}</p></div></div>

      <section className="card stack-s">
        <h2>{t('howTitle')}</h2>
        <ol className="items">
          {(['step1', 'step2', 'step3'] as const).map((step, i) => (
            <li key={step} style={{ justifyContent: 'flex-start', alignItems: 'flex-start' }}>
              <span className="mono muted">{i + 1}</span>
              <div>{t(`${step}Title`)}<div className="muted">{t(`${step}Desc`)}</div></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="card stack-s">
        <h2>{t('optionsTitle')}</h2>
        <ul className="items">
          {OPTIONS.map(({ id, url }) => (
            <li key={id} style={{ flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 260px' }}>{t(`${id}Title`)}<div className="muted">{t(`${id}Desc`)}</div></div>
              <a href={url} target="_blank" rel="noopener noreferrer" className="btn">{t('open', { name: t(`${id}Title`) })}</a>
            </li>
          ))}
        </ul>
      </section>
      <p className="muted">{t('thirdParty')}</p>
    </div>
  );
});
