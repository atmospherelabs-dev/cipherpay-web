'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { CopyButton } from '@/components/CopyButton';

const ZIPHER_CLI = 'npm i -g @cipherpay/zipher-cli';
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
              <div style={{ flex: '1 1 260px' }}>{t(`${id}Title`)}<div className="muted">{t(`${id}Desc`)}</div>
                {id === 'zipher' && (
                  <div className="row" style={{ gap: '4px 16px', marginTop: 8 }}>
                    <span className="row" style={{ gap: 8 }}><code className="mono">{ZIPHER_CLI}</code><CopyButton text={ZIPHER_CLI} label="" /></span>
                    <a className="link" href="https://github.com/atmospherelabs-dev/zipher-app" target="_blank" rel="noopener noreferrer">GitHub</a>
                    <a className="link" href="https://www.npmjs.com/package/@cipherpay/zipher-cli" target="_blank" rel="noopener noreferrer">npm</a>
                  </div>
                )}
              </div>
              <a href={url} target="_blank" rel="noopener noreferrer" className="btn">{t('open', { name: t(`${id}Title`) })}</a>
            </li>
          ))}
        </ul>
      </section>
      <p className="muted">{t('thirdParty')}</p>
    </div>
  );
});
