import { Link } from '@/i18n/navigation';
import { LogoMark } from '@/components/Logo';
import { SmartCTA } from '@/components/SmartCTA';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { DemoQR } from '@/components/DemoQR';
import { MeshGradient } from '@/components/MeshGradient';
import { AnimatedSection, StaggerChildren, StaggerItem } from '@/components/AnimatedSection';
import { CodeTabs } from '@/components/CodeTabs';
import { PrivacyTable } from '@/components/PrivacyTable';
import { AgentFlow } from '@/components/AgentFlow';
import { IntegrationLogoBar } from '@/components/IntegrationLogoBar';
import { UseCasesSection } from '@/components/UseCasesSection';
import { CheckoutPrivacySection } from '@/components/CheckoutPrivacySection';
import { getTranslations } from 'next-intl/server';
import type { CSSProperties } from 'react';
import styles from './page.module.css';

const onlinePaymentNetworks = [
  { network: 'Ethereum', icon: 'eth', assets: ['ETH', 'USDC', 'USDT'] },
  { network: 'Base', icon: 'base', assets: ['ETH', 'USDC'] },
  { network: 'Arbitrum', icon: 'arb', assets: ['ETH', 'USDC'] },
  { network: 'Solana', icon: 'sol', assets: ['SOL', 'USDC', 'USDT'] },
  { network: 'TRON', icon: 'tron', assets: ['TRX', 'USDT'] },
  { network: 'Bitcoin', icon: 'btc', assets: ['BTC'] },
];

// Asset labels light up one token at a time, in this order, on a shared beat.
const animatedTokens = ['BTC', 'ETH', 'SOL', 'USDC', 'USDT', 'TRX'];

const codeTabs = [
  {
    label: 'cURL',
    tag: 'REST API',
    code: `curl -X POST https://api.cipherpay.app/api/invoices \\
  -H "Authorization: Bearer cpay_sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"amount": 29.99, "currency": "USD", "product_name": "T-Shirt"}'

# Response:
# {
#   "invoice_id": "a1b2c3...",
#   "memo_code": "CP-C6CDB775",
#   "price_zec": 0.12345678,
#   "zcash_uri": "zcash:u1...?amount=0.12345678&memo=...",
#   "payment_address": "u1...",
#   "expires_at": "2026-02-21T13:30:00Z"
# }`,
  },
  {
    label: 'TypeScript',
    tag: 'SDK',
    code: `import CipherPay from '@cipherpay/sdk';

const cp = new CipherPay('cpay_sk_...');

const invoice = await cp.invoices.create({
  amount: 29.99,
  currency: 'USD',
  product_name: 'T-Shirt',
});

console.log(invoice.zcash_uri);
// → "zcash:u1...?amount=0.12345678&memo=..."`,
  },
  {
    label: 'x402',
    tag: '@cipherpay/x402',
    code: `import { zcashPaywall } from '@cipherpay/x402/express';

// One line — handles x402, MPP, and session tokens
app.use('/api/premium', zcashPaywall({
  amount: 0.001,
  address: 'u1abc...',
  apiKey: process.env.CIPHERPAY_API_KEY,
}));

// Agents pay with ZEC, you get the data
app.get('/api/premium/data', (req, res) => {
  res.json({ temperature: 18 });
});`,
  },
  {
    label: 'Agent CLI',
    tag: '@cipherpay/zipher-cli',
    code: `# Pay for a paywalled API — auto-detects x402 or MPP
$ zipher-cli pay https://api.example.com/premium/data

# Or open a prepaid session for bulk access
$ zipher-cli session open \\
    --merchant abc123 \\
    --deposit 0.01 \\
    --cost-per-request 1000

# Then use the session token
$ zipher-cli session request \\
    --url https://api.example.com/premium/data`,
  },
  {
    label: 'MCP',
    tag: '@cipherpay/mcp',
    code: `// Add to claude_desktop_config.json or mcp.json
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
}

// Then ask your AI: "Verify tx abc123 paid 0.001 ZEC"
// Or: "Open a session for merchant xyz"`,
  },
];

export default async function LandingPage() {
  const t = await getTranslations('landing');
  const demo = await getTranslations('pos.demo');

  return (
    <div style={{ minHeight: '100vh', fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13, lineHeight: 1.6 }}>
      <SiteHeader />

      {/* 1. Hero */}
      <section style={{ padding: '100px 24px 80px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        <MeshGradient />
        <AnimatedSection style={{ maxWidth: 700, margin: '0 auto', position: 'relative' }}>
          <h1 className="hero-title" style={{ fontWeight: 700, letterSpacing: -1.5, marginBottom: 20, lineHeight: 1.08 }}>
            {t.rich('heroTitle', {
              purple: (chunks) => <span className="hero-accent">{chunks}</span>,
            })}
          </h1>

          <p style={{ fontSize: 15, color: 'var(--cp-text-muted)', maxWidth: 520, margin: '0 auto 36px', lineHeight: 1.8, fontWeight: 400 }}>
            {t('heroSubtitle')}
          </p>

          <div className="hero-cta">
            <SmartCTA className="btn-primary" style={{ padding: '14px 32px', fontSize: 12 }}>
              {t('ctaStart')}
            </SmartCTA>
            <Link href="/demo" className="btn" style={{ padding: '14px 32px', fontSize: 12 }}>
              {demo('try')}
            </Link>
          </div>

          <IntegrationLogoBar />
        </AnimatedSection>
      </section>

      {/* 2. Use Cases (Built For) */}
      <UseCasesSection />

      {/* 3. How it works */}
      <section id="how-it-works" style={{ borderTop: '1px solid var(--cp-border)', padding: '80px 24px', position: 'relative', overflow: 'hidden' }}>
        <MeshGradient variant="steps" className="mesh-gradient-steps" colors={['#00D4FF', '#8FE1FF', '#F4B728', '#FFE876']} />
        <div style={{ maxWidth: 900, margin: '0 auto', position: 'relative' }}>
          <AnimatedSection>
            <div className="section-title" style={{ textAlign: 'center', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><LogoMark size={8} /> {t('ctaHowItWorks')}</div>
            <h2 style={{ fontSize: 24, fontWeight: 700, textAlign: 'center', marginBottom: 56 }}>
              {t('howItWorksTitle')}
            </h2>
          </AnimatedSection>

          <StaggerChildren className="steps-grid">
            <StaggerItem className="step-col">
              <div className="step-header">
                <div className="step-title">{t('step1')}</div>
                <div className="step-desc">{t('step1Desc')}</div>
              </div>
              <div className="step-preview" aria-hidden="true">
                <div className="step-preview-bar">
                  <span style={{ fontSize: 7, color: 'var(--cp-cyan)', fontWeight: 700, letterSpacing: 1 }}>CIPHERPAY</span>
                  <span style={{ fontSize: 7, color: 'var(--cp-text-dim)', letterSpacing: 1 }}>REGISTER</span>
                </div>
                <div style={{ padding: '10px 12px' }}>
                  <div className="step-preview-label">STORE NAME</div>
                  <div className="step-preview-input">Acme Store</div>
                  <div className="step-preview-label" style={{ marginTop: 6 }}>UNIFIED VIEWING KEY</div>
                  <div className="step-preview-input" style={{ color: 'var(--cp-text-dim)', fontSize: 8 }}>uview1qxf5rn2...k9w7mzj</div>
                  <div className="step-preview-label" style={{ marginTop: 6 }}>DASHBOARD PASSWORD</div>
                  <div className="step-preview-input">
                    <span style={{ letterSpacing: 2 }}>••••••••••</span>
                  </div>
                  <div className="step-preview-btn">CREATE ACCOUNT</div>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem className="step-col">
              <div className="step-header">
                <div className="step-title">{t('step2')}</div>
                <div className="step-desc">{t('step2Desc')}</div>
              </div>
              <div className="step-preview" aria-hidden="true">
                <div className="step-preview-bar">
                  <span style={{ fontSize: 7, color: 'var(--cp-text-muted)', letterSpacing: 1 }}>PRODUCTS</span>
                  <span style={{ fontSize: 7, color: 'var(--cp-cyan)', fontWeight: 600 }}>+ NEW</span>
                </div>
                <div style={{ padding: '6px 12px' }}>
                  <div className="step-preview-product">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 9, color: 'var(--cp-text)' }}>Premium T-Shirt</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>premium-t-shirt · one-time</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: 9, color: 'var(--cp-cyan)' }}>$29.99</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>USD</div>
                    </div>
                  </div>
                  <div className="step-preview-product">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 9, color: 'var(--cp-text)' }}>Hoodie</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>hoodie · one-time</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: 9, color: 'var(--cp-cyan)' }}>€59.99</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>EUR</div>
                    </div>
                  </div>
                  <div className="step-preview-product">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 9, color: 'var(--cp-text)' }}>API Access</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>api-access · recurring</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: 9, color: 'var(--cp-cyan)' }}>€9.99</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>EUR/mo</div>
                    </div>
                  </div>
                  <div className="step-preview-product">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 9, color: 'var(--cp-text)' }}>VPN Monthly</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>vpn-monthly · recurring</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: 9, color: 'var(--cp-cyan)' }}>$4.99</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>USD/mo</div>
                    </div>
                  </div>
                  <div className="step-preview-product" style={{ borderBottom: 'none' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 9, color: 'var(--cp-text)' }}>Donation</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>donation · one-time</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: 9, color: 'var(--cp-cyan)' }}>$10.00</div>
                      <div style={{ fontSize: 7, color: 'var(--cp-text-dim)' }}>USD</div>
                    </div>
                  </div>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem className="step-col">
              <div className="step-header">
                <div className="step-title">{t('step3')}</div>
                <div className="step-desc">{t('step3Desc')}</div>
              </div>
              <div className="step-preview" aria-hidden="true">
                <div className="step-preview-bar">
                  <span style={{ fontSize: 7, color: 'var(--cp-text-muted)', letterSpacing: 1 }}>CHECKOUT</span>
                  <span className="step-preview-badge-pending">14:59</span>
                </div>
                <div style={{ padding: '8px 12px', textAlign: 'center' }}>
                  <div style={{ fontSize: 8, letterSpacing: 1, color: 'var(--cp-text-dim)', marginBottom: 2 }}>ACME STORE</div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--cp-text)', marginBottom: 4 }}>Premium T-Shirt</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--cp-text)' }}>$29.99</div>
                  <div style={{ fontSize: 9, color: 'var(--cp-cyan)', marginBottom: 10 }}>≈ 0.1234 ZEC</div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <DemoQR />
                  </div>
                  <div style={{ fontSize: 7, color: 'var(--cp-text-dim)', letterSpacing: 1, marginTop: 6 }}>SCAN WITH YOUR ZCASH WALLET</div>
                  <div className="step-preview-btn" style={{ marginTop: 8 }}>OPEN IN WALLET</div>
                </div>
              </div>
            </StaggerItem>
          </StaggerChildren>

        </div>
      </section>

      <section id="payment-methods" className={styles.paymentMethods} aria-labelledby="payment-methods-title">
        <div className={styles.paymentMethodsInner}>
          <div className={`section-title ${styles.eyebrow}`}>
            <LogoMark size={8} /> {t('paymentMethods.label')}
          </div>
            <h2 id="payment-methods-title" className={styles.title}>
              {t.rich('paymentMethods.title', {
                line: (chunks) => <span className={styles.titleLine}>{chunks}</span>,
              })}
            </h2>
            <p className={styles.description}>
              {t('paymentMethods.description')}
            </p>
          <div className={styles.flowPanel}>
            <div className={styles.paymentFlow}>
              <div className={styles.paymentGroup}>
                <div className={styles.label}>{t('paymentMethods.customerPays')}</div>
                <ul className={styles.networkGrid}>
                  {onlinePaymentNetworks.map(({ network, icon, assets }) => (
                    <li key={network} className={styles.networkRow}>
                      <img className={styles.networkIcon} src={`/chains/${icon}.png`} alt="" width={22} height={22} />
                      <div className={styles.networkDetails}>
                        <h3 className={styles.networkName}>{network}</h3>
                        <ul className={styles.assetList}>
                          {assets.map(symbol => (
                            <li key={symbol} className={styles.asset} style={{ '--i': animatedTokens.indexOf(symbol) } as CSSProperties}>{symbol}</li>
                          ))}
                        </ul>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className={styles.connector} aria-hidden="true">
                <div className={styles.connectorTrack}>
                  <svg width="36" height="24" viewBox="0 0 36 24" fill="none">
                    <path d="M2 12H33M26 5L33 12L26 19" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className={styles.connectorPulse} />
                </div>
              </div>
              <div className={styles.receiveGroup}>
                <div className={styles.label}>{t('paymentMethods.youReceive')}</div>
                <div className={styles.receivedAsset}>
                  <img src="/tokens/zec.png" alt="" width={40} height={40} />
                  <strong>{t('paymentMethods.shieldedZec')}</strong>
                </div>
                <p className={styles.walletCopy}>{t('paymentMethods.directWallet')}</p>
              </div>
            </div>
            <p className={styles.provider}>{t('paymentMethods.provider')}</p>
          </div>
            <p className={styles.availability}>{t('paymentMethods.availability')}</p>
        </div>
      </section>

      {/* 4. Checkout Privacy */}
      <CheckoutPrivacySection />

      {/* 5. For Developers — all code in one place */}
      <section style={{ borderTop: '1px solid var(--cp-border)', padding: '80px 24px' }}>
        <AnimatedSection style={{ maxWidth: 700, margin: '0 auto' }}>
          <div className="section-title" style={{ textAlign: 'center', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><LogoMark size={8} /> {t('forDevelopers')}</div>
          <h2 style={{ fontSize: 24, fontWeight: 700, textAlign: 'center', marginBottom: 32 }}>
            {t('oneApiCall')}
          </h2>

          <CodeTabs tabs={codeTabs} />
        </AnimatedSection>
      </section>

      {/* 6. AI Agents — privacy table + flow diagram */}
      <section id="agents" className="section-agents" style={{ borderTop: '1px solid var(--cp-border)', padding: '80px 24px', position: 'relative', overflow: 'hidden' }}>
        <MeshGradient variant="agents" colors={['#8FE1FF', '#00D4FF', '#56D4C8', '#FFE876']} />
        <div style={{ maxWidth: 900, margin: '0 auto', position: 'relative' }}>
          <AnimatedSection>
            <div className="section-title" style={{ textAlign: 'center', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><LogoMark size={8} /> {t('agentsTitle')}</div>
            <h2 style={{ fontSize: 24, fontWeight: 700, textAlign: 'center', marginBottom: 16 }}>
              {t('agentsSubtitle')}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--cp-text-muted)', textAlign: 'center', maxWidth: 560, margin: '0 auto 12px', lineHeight: 1.8 }}>
              {t('agentsDesc')}
            </p>
            <p style={{ fontSize: 13, color: 'var(--cp-cyan)', textAlign: 'center', fontWeight: 600, marginBottom: 40 }}>
              {t('agentsDescHighlight')}
            </p>
          </AnimatedSection>

          <PrivacyTable
            header={{
              label: <>&nbsp;</>,
              publicLabel: t('agentsPrivacyTitle'),
              zcashLabel: t('agentsPrivacyZcash'),
            }}
            rows={(['Row1', 'Row2', 'Row3', 'Row4', 'Row5'] as const).map((row) => ({
              label: t(`agentsPrivacy${row}`),
              publicText: t('agentsPrivacyVisible'),
              privateText: t('agentsPrivacyHidden'),
            }))}
          />

          <div style={{ marginTop: 24 }}>
            <AgentFlow
              title={t('agentsHow')}
              tag="x402 / MPP"
              steps={[
                { actor: 'agent', title: t('agentsStep1'), detail: 'GET /api/premium — no credentials' },
                { actor: 'server', title: t('agentsStep2'), detail: '402 Payment Required — amount, address, memo' },
                { actor: 'agent', title: t('agentsStep3'), detail: 'Orchard shielded tx — sender, receiver, amount encrypted' },
                { actor: 'cipherpay', title: t('agentsStep4'), detail: 'IVK trial decryption — stateless, no custody' },
                { actor: 'server', title: t('agentsStep5'), detail: '200 OK — resource delivered' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 7. CTA */}
      <section style={{ borderTop: '1px solid var(--cp-border)', padding: '80px 24px', position: 'relative', overflow: 'hidden' }}>
        <MeshGradient
          variant="cta"
          colors={['#8FE1FF', '#00D4FF', '#F4B728', '#FFE876']}
        />
        <AnimatedSection style={{ maxWidth: 500, margin: '0 auto', textAlign: 'center', position: 'relative' }}>
          <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 12 }}>
            {t('readyTitle')}
          </h2>
          <p style={{ fontSize: 12, color: 'var(--cp-text-muted)', marginBottom: 24, lineHeight: 1.8 }}>
            {t('readySubtitle')}
          </p>
          <SmartCTA className="btn-primary" style={{ padding: '12px 32px', fontSize: 12 }}>
            {t('ctaRegister')}
          </SmartCTA>
        </AnimatedSection>
      </section>

      <SiteFooter />
    </div>
  );
}
