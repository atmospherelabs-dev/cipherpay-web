'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Logo } from '@/components/Logo';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PaymentIcon } from '@/components/PaymentJourney';
import { QRCode } from '@/components/QRCode';
import { SmartCTA } from '@/components/SmartCTA';
import { assets, coffee, demoQuote, readWalletFragment, walletFragment, type DemoAsset, type DemoOrder } from '@/lib/demo-sale';
import { CustomKeypad } from '../pos/CustomKeypad';
import checkout from '@/components/CrosschainCheckout.module.css';
import styles from './demo.module.css';

type Stage = 'edit' | 'checkout' | 'wallet' | 'converting' | 'detected' | 'receipt';

function Token({ asset }: { asset: DemoAsset }) {
  return <img src={`/tokens/${asset.toLowerCase()}.png`} width={19} height={19} alt="" />;
}

function Wallet({ children, onCancel }: { children: React.ReactNode; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="wallet-title" className={styles.wallet} onCancel={onCancel}>
      {children}
    </dialog>
  );
}

export default function CheckoutDemo() {
  const t = useTranslations('pos.demo');
  const locale = useLocale();
  const [order, setOrder] = useState<DemoOrder>(coffee);
  const [asset, setAsset] = useState<DemoAsset>('ZEC');
  const [stage, setStage] = useState<Stage>('checkout');
  const [origin, setOrigin] = useState('');
  const [fromScan, setFromScan] = useState(false);
  const fiat = new Intl.NumberFormat(locale, {
    style: 'currency', currency: order.currency, minimumFractionDigits: 2,
  }).format(order.cents / 100);
  const item = order === coffee ? t('coffee') : order.label || t('custom');
  const { spend, zec } = demoQuote(order, asset);
  const qr = origin && origin + '/' + locale + '/demo' + walletFragment(order, asset);
  const confirming = stage === 'converting' || stage === 'detected';

  useEffect(() => {
    setOrigin(window.location.origin);
    const scanned = readWalletFragment(window.location.hash);
    if (!scanned) return;
    setFromScan(true);
    setOrder(scanned.order);
    setAsset(scanned.asset);
    setStage('wallet');
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  useEffect(() => {
    if (stage !== 'converting' && stage !== 'detected') return;
    const timer = window.setTimeout(
      () => setStage(stage === 'converting' ? 'detected' : 'receipt'),
      stage === 'converting' ? 2000 : 4000,
    );
    return () => window.clearTimeout(timer);
  }, [stage]);

  const amount = <bdi dir="ltr" className={styles.token}><Token asset={asset} />{spend} {asset}</bdi>;
  const received = <bdi dir="ltr" className={styles.token}><Token asset="ZEC" />{zec} ZEC</bdi>;
  const demo = <span className={styles.demo}>{t('banner')}</span>;

  return (
    <div className={styles.page}>
      <header className={`site-header ${checkout.checkoutHeader} ${styles.header}`}>
        <Link href="/"><Logo size="sm" /></Link>
        <div className={checkout.checkoutActions}>
          <LanguageSwitcher size={40} />
          <ThemeToggle size={40} />
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.column}>
          {demo}
          {stage === 'edit' && (
            <div className={styles.keypad}>
              <CustomKeypad practice onBack={() => setStage('checkout')}
                onSubmit={(value, currency, note) => {
                  setOrder({ cents: Math.round(value * 100), currency, label: note.trim() });
                  setFromScan(false);
                  setStage('checkout');
                }} />
            </div>
          )}

          {(stage === 'checkout' || stage === 'wallet') && (
            <section className={styles.checkout} aria-label={t('preview')}>
              <div className={styles.merchant}>
                <span className={styles.shopIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9h14v4a7 7 0 0 1-14 0zM17 10h1.5a3 3 0 0 1 0 6h-2M3 21h16M7 3v2m4-3v3m4-2v2"/>
                  </svg>
                </span>
                <div><h1>Orbit Coffee</h1><p><bdi>{item}</bdi></p></div>
                <button className={styles.edit} onClick={() => setStage('edit')}>{t('edit')}</button>
              </div>
              <div className={styles.total}><bdi>{fiat}</bdi></div>
              <div className={checkout.zecAmount}>{amount}</div>
              <div className={`${checkout.tabs} ${styles.tabs}`} role="group" aria-label={t('payWith')}>
                {assets.map(symbol => (
                  <button key={symbol} aria-pressed={asset === symbol} onClick={() => setAsset(symbol)}>
                    <span className={checkout.methodTitle} dir="ltr"><Token asset={symbol} />{symbol}</span>
                  </button>
                ))}
              </div>
              <div className={styles.qr} aria-label={t('scan')} role="img">
                {qr && <QRCode data={qr} size={228} />}
              </div>
              <p className={styles.caption}>{t('scan')}</p>
              <button className={`btn-primary ${styles.action}`} onClick={() => setStage('wallet')}>
                <PaymentIcon kind="wallet" />{t('open')}
              </button>
              <p className={styles.shield}><PaymentIcon kind="shield" />{t('settles')}</p>
            </section>
          )}

          {stage === 'wallet' && (
            <Wallet onCancel={() => setStage('checkout')}>
              <div className={styles.walletHead}>
                <span><PaymentIcon kind="wallet" />{t('wallet')}</span>
                <button aria-label={t('back')} onClick={() => setStage('checkout')}>×</button>
              </div>
              <h2 id="wallet-title">{t('review')}</h2>
              <strong className={styles.debit}>{amount}</strong>
              <dl className={styles.details}>
                <div><dt>{t('to')}</dt><dd>Orbit Coffee</dd></div>
                <div><dt><bdi>{item}</bdi></dt><dd><bdi>{fiat}</bdi></dd></div>
                {asset !== 'ZEC' && <div><dt>{t('storeGets')}</dt><dd>{received}</dd></div>}
              </dl>
              <p className={styles.caption}>{fromScan ? t('standalone') : t('sample')}</p>
              <button className={`btn-primary ${styles.action}`} onClick={() => setStage(asset === 'ZEC' ? 'detected' : 'converting')}>
                {t('pay', { amount: fiat })}
              </button>
            </Wallet>
          )}

          <div role="status" aria-live="polite" aria-atomic="true">
            {confirming && (
              <section className={styles.progress}>
                <div className={styles.orbit}><PaymentIcon kind={stage === 'converting' ? 'swap' : 'shield'} /></div>
                <h1>{stage === 'converting' ? t('converting', { asset }) : t('detected')}</h1>
                <div className={styles.pendingAmount}>{stage === 'converting' ? amount : received}</div>
                <ol className={styles.timeline}>
                  <li><PaymentIcon kind="check" />{t('sent', { asset })}</li>
                  {asset !== 'ZEC' && <li>{stage === 'converting' ? <span className={checkout.paymentSpinner} /> : <PaymentIcon kind="check" />}{t('conversion')}</li>}
                  <li>{stage === 'detected' ? <span className={checkout.paymentSpinner} /> : <i />}{t('block')}</li>
                </ol>
              </section>
            )}
            {stage === 'receipt' && (
              <section className={styles.receipt}>
                <div className={styles.tick}><PaymentIcon kind="check" /></div>
                <h1>{t('complete')}</h1>
                <div className={styles.eyebrow}>{t('receipt')}</div>
                <dl className={styles.details}>
                  <div><dt>Orbit Coffee</dt><dd>{order.currency}</dd></div>
                  <div><dt>1 × <bdi>{item}</bdi></dt><dd><bdi>{fiat}</bdi></dd></div>
                  <div><dt>{t('paid')}</dt><dd>{amount}</dd></div>
                  <div className={styles.net}><dt>{t('storeGets')}</dt><dd>{received}</dd></div>
                </dl>
                <p className={styles.shield}><PaymentIcon kind="shield" />{t('shielded')}</p>
                <button className={`btn-primary ${styles.action}`} onClick={() => { setAsset('ZEC'); setStage('edit'); }}>{t('again')}</button>
              </section>
            )}
          </div>
          {!confirming && <SmartCTA className={styles.start}>{t('start')} <span aria-hidden="true">→</span></SmartCTA>}
        </div>
      </main>
    </div>
  );
}
