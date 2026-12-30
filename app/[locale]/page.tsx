import type { CSSProperties, ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SmartCTA } from '@/components/SmartCTA';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { DemoQR } from '@/components/DemoQR';
import { MeshGradient } from '@/components/MeshGradient';
import { CodeTabs } from '@/components/CodeTabs';
import styles from './page.module.css';

const networks = [
  { name: 'Ethereum', icon: 'eth', assets: ['ETH', 'USDC', 'USDT'] },
  { name: 'Base', icon: 'base', assets: ['ETH', 'USDC'] },
  { name: 'Arbitrum', icon: 'arb', assets: ['ETH', 'USDC'] },
  { name: 'Solana', icon: 'sol', assets: ['SOL', 'USDC', 'USDT'] },
  { name: 'TRON', icon: 'tron', assets: ['TRX', 'USDT'] },
  { name: 'Bitcoin', icon: 'btc', assets: ['BTC'] },
];

// Asset labels light up one token at a time, in this order, on a shared beat.
const animatedTokens = ['BTC', 'ETH', 'SOL', 'USDC', 'USDT', 'TRX'];

const codeTabs = [
  {
    label: 'cURL',
    code: `curl -X POST https://api.cipherpay.app/api/invoices \\
  -H "Authorization: Bearer cpay_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount": 29.99, "currency": "USD", "product_name": "T-Shirt"}'

# Response (shortened):
# {
#   "invoice_id": "a1b2c3...",
#   "checkout_token": "...",
#   "memo_code": "CP-C6CDB775",
#   "price_zec": 0.12345678,
#   "zcash_uri": "zcash:u1...?amount=0.12345678&memo=..."
# }`,
  },
  {
    label: 'x402',
    code: `// npm install @cipherpay/x402
import { zcashPaywall } from '@cipherpay/x402/express';

app.use('/api/premium', zcashPaywall({
  amount: 0.001,
  address: 'u1abc...',
  apiKey: process.env.CIPHERPAY_API_KEY,
}));

// Runs only after the ZEC payment is verified
app.get('/api/premium/data', (req, res) => {
  res.json({ temperature: 18 });
});`,
  },
  {
    label: 'Agent CLI',
    code: `# npm install -g @cipherpay/zipher-cli
# Pay for a paywalled API, x402 or MPP
$ zipher pay https://api.example.com/premium/data

# Or open a prepaid session for many requests
$ zipher session open \\
    --merchant-id abc123 \\
    --pay-to <merchant address> \\
    --deposit 1000000`,
  },
  {
    label: 'MCP',
    code: `// claude_desktop_config.json or mcp.json
{
  "mcpServers": {
    "cipherpay": {
      "command": "npx",
      "args": ["@cipherpay/mcp"],
      "env": {
        "CIPHERPAY_API_KEY": "cpay_sk_..."
      }
    }
  }
}`,
  },
];

const ZEC = <bdi className={styles.mono}>0.12345678 ZEC</bdi>;

export default async function LandingPage() {
  const t = await getTranslations('landing');
  const accent = (chunks: ReactNode) => <span className={styles.accent}>{chunks}</span>;

  return (
    <div className={styles.home}>
      <SiteHeader />
      <main>
        <section className={styles.hero}>
          <div className={styles.mesh}><MeshGradient /></div>
          <div className={styles.heroInner}>
            <div>
              <h1>{t.rich('hero.title', { accent })}</h1>
              <p className={styles.lead}>{t('hero.subtitle')}</p>
              <div className={styles.actions}>
                <SmartCTA className="btn-primary">{t('createAccount')}</SmartCTA>
                <a href="#how-it-works" className="btn">{t('hero.howItWorks')}</a>
              </div>
              <p className={styles.small}>{t('hero.nonCustodial')}</p>
            </div>

            <div className={styles.sample} role="img" aria-label={t('sample.label')}>
              <div className={`${styles.card} ${styles.checkout}`} aria-hidden="true">
                <div className={styles.split}><span>Acme Store</span><span className={styles.mono}>14:59</span></div>
                <strong>{t('sample.product')}</strong>
                <div className={styles.price}>$29.99</div>
                <div className={styles.accent}>{ZEC}</div>
                <div className={styles.qr}><DemoQR /></div>
                <span className={styles.small}>{t('sample.scan')}</span>
                <span className={styles.fakeButton}>{t('sample.open')}</span>
              </div>
              <div className={`${styles.card} ${styles.received}`} aria-hidden="true">
                <div className={styles.split}><strong>{t('sample.received')}</strong><span className={styles.badge}>{t('sample.confirmed')}</span></div>
                <div className={styles.split}><span>{t('sample.product')}</span>{ZEC}</div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className={styles.section}>
          <div className={styles.inner}>
            <h2>{t('steps.title')}</h2>
            <ol className={styles.cards}>
              <Step n={1} title={t('steps.connectTitle')} text={t('steps.connectText')}>
                <span>{t('steps.viewingKey')}</span>
                <div className={`${styles.fakeInput} ${styles.mono}`} dir="ltr">uview1qxf5rn2…k9w7mzj</div>
                <span className={styles.fakeButton}>{t('steps.createAccount')}</span>
              </Step>
              <Step n={2} title={t('steps.invoiceTitle')} text={t('steps.invoiceText')}>
                <span>{t('steps.amount')}</span>
                <div className={`${styles.fakeInput} ${styles.split}`}><b>29.99</b><span>USD</span></div>
                <span className={styles.fakeButton}>{t('steps.createInvoice')}</span>
              </Step>
              <Step n={3} title={t('steps.paidTitle')} text={t('steps.paidText')}>
                <span>{t('steps.dashboard')}</span>
                <div className={`${styles.fakeInput} ${styles.split}`}><b>{t('sample.received')}</b><span className={styles.badge}>{t('sample.confirmed')}</span></div>
                <div className={`${styles.fakeInput} ${styles.split}`}><span>{t('steps.youReceived')}</span>{ZEC}</div>
              </Step>
            </ol>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.inner}>
            <h2>{t('uses.title')}</h2>
            <div className={styles.cards}>
              <UseCase title={t('uses.onlineTitle')} text={t('uses.onlineText')} image="shopify-store" links={[['/docs/shopify', 'Shopify'], ['/docs/woocommerce', 'WooCommerce']]} />
              <UseCase title={t('uses.inPersonTitle')} text={t('uses.inPersonText')} image="pos-retail" links={[['/docs/pos', t('uses.posLink')]]} />
              <UseCase title={t('uses.agentsTitle')} text={t('uses.agentsText')} links={[['/docs/x402', 'x402'], ['/docs/mcp', 'MCP']]} />
            </div>
          </div>
        </section>

        <section id="payment-methods" className={styles.section}>
          <div className={styles.inner}>
            <h2>{t('methods.title')}</h2>
            <p className={styles.sub}>{t('methods.subtitle')}</p>
            <div className={`${styles.card} ${styles.flow}`}>
              <ul className={styles.networks}>
                {networks.map(({ name, icon, assets }) => (
                  <li key={name}>
                    <img src={`/chains/${icon}.png`} alt="" width={26} height={26} />
                    <div>
                      <h3>{name}</h3>
                      <ul className={styles.assets} dir="ltr">
                        {assets.map(symbol => (
                          <li key={symbol} style={{ '--i': animatedTokens.indexOf(symbol) } as CSSProperties}>{symbol}</li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
              <svg className={styles.arrow} aria-hidden="true" width="36" height="24" viewBox="0 0 36 24" fill="none">
                <path d="M2 12H33M26 5L33 12L26 19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className={styles.receive}>
                <span>{t('methods.youReceive')}</span>
                <strong><img src="/tokens/zec.png" alt="" width={38} height={38} />{t('methods.shieldedZec')}</strong>
                <span>{t('methods.toWallet')}</span>
              </div>
            </div>
            <p className={`${styles.small} ${styles.center}`}>{t('methods.note')}</p>

            <div className={`${styles.card} ${styles.privacy}`}>
              <table>
                <thead>
                  <tr><th scope="col">{t('privacy.title')}</th><th scope="col">{t('privacy.zec')}</th><th scope="col">{t('privacy.other')}</th></tr>
                </thead>
                <tbody>
                  <tr><th scope="row">{t('privacy.who')}</th><td className={styles.accent}>{t('privacy.hidden')}</td><td>{t('privacy.whoOther')}</td></tr>
                  <tr><th scope="row">{t('privacy.amount')}</th><td className={styles.accent}>{t('privacy.hidden')}</td><td>{t('privacy.amountOther')}</td></tr>
                  <tr><th scope="row">{t('privacy.wallet')}</th><td className={styles.accent}>{t('privacy.hidden')}</td><td className={styles.accent}>{t('privacy.hidden')}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="developers" className={styles.section}>
          <div className={`${styles.inner} ${styles.developers}`}>
            <div>
              <h2>{t('developers.title')}</h2>
              <p className={styles.lead}>{t('developers.text')}</p>
              <Link href="/docs/api-ref" className={styles.link}>{t('developers.link')}</Link>
            </div>
            <CodeTabs tabs={codeTabs} label={t('developers.tabs')} />
          </div>
        </section>

        <section className={`${styles.section} ${styles.end}`}>
          <h2>{t('end.title')}</h2>
          <p className={styles.lead}>{t('end.text')}</p>
          <div className={styles.actions}>
            <SmartCTA className="btn-primary">{t('createAccount')}</SmartCTA>
            <Link href="/docs" className="btn">{t('end.docs')}</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  return (
    <li className={`${styles.card} ${styles.body}`}>
      <span className={styles.number} aria-hidden="true">{n}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className={styles.preview} aria-hidden="true">{children}</div>
    </li>
  );
}

function UseCase({ title, text, image, links }: { title: string; text: string; image?: string; links: [string, string][] }) {
  return (
    <div className={styles.card}>
      {image
        ? <div className={styles.media} style={{ backgroundImage: `url(/use-cases/${image}.webp)`, backgroundPosition: image === 'pos-retail' ? 'center' : 'top' }} />
        : (
          <div className={`${styles.media} ${styles.terminal}`} dir="ltr" aria-hidden="true">
            <span>GET /api/premium</span>
            <span className={styles.warn}>402 Payment Required</span>
            <span>agent pays in shielded ZEC</span>
            <span className={styles.ok}>200 OK</span>
          </div>
        )}
      <div className={styles.body}>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className={styles.links}>{links.map(([href, label]) => <Link key={href} href={href} className={styles.link}>{label}</Link>)}</div>
      </div>
    </div>
  );
}
