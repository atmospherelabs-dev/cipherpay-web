'use client';

import { Code, CodeBlock, Step, Callout, SectionDivider, Paragraph, SectionTitle, Strong, Expandable } from '../components/DocComponents';

export default function ZipherCliSection() {
  return (
    <>

      <div style={{ display: 'inline-block', fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '3px 8px', borderRadius: 3, background: 'rgba(245,158,11,0.12)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.25)', marginBottom: 12 }}>
        EARLY BETA
      </div>

      <Paragraph>
        <Strong>@cipherpay/zipher-cli</Strong> is a headless Zcash light wallet built for AI agents.
        It runs locally, manages keys, syncs with the network, and can pay for APIs autonomously —
        handling x402, MPP, and CipherPay sessions out of the box.
      </Paragraph>

      <Callout type="info">
        The CLI is the agent-side counterpart to <Code>@cipherpay/x402</Code> (merchant middleware).
        While the middleware protects your API, the CLI lets agents interact with paywalled APIs.
      </Callout>

      <SectionDivider />

      <SectionTitle>Install</SectionTitle>
      <CodeBlock lang="bash" code={`npm install -g @cipherpay/zipher-cli`} />
      <Paragraph>
        Or run directly without installing:
      </Paragraph>
      <CodeBlock lang="bash" code={`npx -p @cipherpay/zipher-cli zipher --help`} />

      <SectionDivider />

      <SectionTitle>Quick start</SectionTitle>

      <Step n={1} title="Create a wallet">
        <CodeBlock lang="bash" code={`# Type a passphrase for the wallet's vault (nothing is shown)
read -rs OWS_PASSPHRASE && export OWS_PASSPHRASE

zipher --testnet wallet init`} />
        <Paragraph>
          Creates a Zcash wallet and a spending policy. The seed phrase is encrypted with your passphrase
          and is not printed. Run <Code>zipher --testnet --human wallet backup --show-recovery</Code> in a private terminal to write it down:
          it&apos;s the only way to recover your wallet. Remove <Code>--testnet</Code> to use real ZEC.
        </Paragraph>
      </Step>

      <Step n={2} title="Sync with the network">
        <CodeBlock lang="bash" code={`zipher --testnet address      # get test coins at https://fauzec.com
zipher --testnet sync start
zipher --testnet --human balance`} />
        <Paragraph>
          Downloads and scans the Zcash blockchain. First sync takes a few minutes.
          It stops when the wallet is up to date. Run it again after coins arrive.
        </Paragraph>
      </Step>

      <Step n={3} title="Pay for a paywalled API">
        <CodeBlock lang="bash" code={`zipher pay https://api.example.com/premium/data`} />
        <Paragraph>
          The <Code>pay</Code> command auto-detects whether the server uses x402 or MPP, sends a shielded
          ZEC payment, and retries the request with the payment credential. The response data is printed to stdout.
        </Paragraph>
      </Step>

      <SectionDivider />

      <SectionTitle>Sessions (prepaid credit)</SectionTitle>
      <Paragraph>
        For high-frequency API access, open a session instead of paying per-request:
      </Paragraph>

      <CodeBlock lang="bash" code={`# Open a session with a 0.01 ZEC deposit (amounts are in zatoshis)
zipher session open \\
  --merchant-id abc123 \\
  --pay-to <merchant address> \\
  --deposit 1000000

# Use the session token for subsequent requests
zipher session request https://api.example.com/premium/data

# List active sessions
zipher session list

# Close and get remaining balance refunded
zipher session close --session-id ses_abc123`} />

      <Callout type="tip">
        Session deposits require a memo in the format <Code>{'zipher:session:{merchant_id}'}</Code>.
        The CLI handles this automatically.
      </Callout>

      <SectionDivider />

      <SectionTitle>x402 commands</SectionTitle>
      <Paragraph>
        For more control over the x402 flow, use the x402 commands with the body of the 402 response:
      </Paragraph>
      <CodeBlock lang="bash" code={`# Step 1: create a payment from the 402 response body (nothing is sent yet)
curl -s https://api.example.com/premium/data | zipher x402 propose

# Step 2: sign and send it
zipher send confirm

# Or pay in one step. This returns the PAYMENT-SIGNATURE header for your retry
curl -s https://api.example.com/premium/data | zipher x402 pay`} />

      <SectionDivider />

      <SectionTitle>Core commands</SectionTitle>
      <div style={{ overflowX: 'auto', marginBottom: 20 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--cp-border)' }}>
              <th style={{ textAlign: 'left', padding: '8px 12px', color: 'var(--cp-text-muted)', fontWeight: 600, fontSize: 10 }}>COMMAND</th>
              <th style={{ textAlign: 'left', padding: '8px 12px', color: 'var(--cp-text-muted)', fontWeight: 600, fontSize: 10 }}>DESCRIPTION</th>
            </tr>
          </thead>
          <tbody>
            {[
              { cmd: 'wallet init', desc: 'Create an encrypted wallet and a spending policy' },
              { cmd: 'wallet restore', desc: 'Restore wallet from seed phrase' },
              { cmd: 'sync start', desc: 'Start syncing with the Zcash network' },
              { cmd: 'balance', desc: 'Show wallet balance' },
              { cmd: 'address', desc: 'Show your Unified Address' },
              { cmd: 'pay <url>', desc: 'Pay for a paywalled API (auto-detects x402/MPP)' },
              { cmd: 'session open', desc: 'Open a prepaid session with ZEC deposit' },
              { cmd: 'session request', desc: 'Make a request using session token' },
              { cmd: 'session list', desc: 'List active sessions' },
              { cmd: 'session close', desc: 'Close a session' },
              { cmd: 'send propose', desc: 'Propose a ZEC transaction (two-step send)' },
              { cmd: 'send confirm', desc: 'Confirm and broadcast a proposed transaction' },
              { cmd: 'policy show', desc: 'Show spending policy (limits, allowlist)' },
              { cmd: 'policy set', desc: 'Set spending limits' },
              { cmd: 'audit', desc: 'View transaction audit log' },
              { cmd: 'daemon start', desc: 'Start background daemon (IPC socket)' },
            ].map(c => (
              <tr key={c.cmd} style={{ borderBottom: '1px solid var(--cp-border)' }}>
                <td style={{ padding: '8px 12px' }}><Code>{c.cmd}</Code></td>
                <td style={{ padding: '8px 12px', color: 'var(--cp-text-dim)' }}>{c.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SectionDivider />

      <SectionTitle>Flags</SectionTitle>
      <div style={{ fontSize: 11, color: 'var(--cp-text-dim)', lineHeight: 2.2, marginBottom: 12 }}>
        <Code>--testnet</Code> — Use testnet instead of mainnet<br />
        <Code>--data-dir &lt;path&gt;</Code> — Custom data directory<br />
        <Code>--human</Code> — Human-readable output (vs JSON default)
      </div>

      <Expandable title="Spending policy">
        <Paragraph>
          The spending policy controls how much the agent can spend without human approval.
          This is critical for autonomous operation — set limits before giving an agent access.
        </Paragraph>
        <CodeBlock lang="bash" code={`# Allow at most 0.01 ZEC per payment (in zatoshis)
zipher policy set --field max_per_tx --value 1000000

# Add an address to the allowlist
zipher policy add-allowlist --address u1merchant...

# View current policy
zipher policy show`} />
      </Expandable>

      <SectionDivider />

      <SectionTitle>CipherPay merchant tools</SectionTitle>
      <Paragraph>
        Agents can create and manage CipherPay invoices directly via MCP or CLI.
        Set <Code>CIPHERPAY_API_KEY</Code> to your merchant API key.
      </Paragraph>
      <div style={{ overflowX: 'auto', marginBottom: 20 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--cp-border)' }}>
              <th style={{ textAlign: 'left', padding: '8px 12px', color: 'var(--cp-text-muted)', fontWeight: 600, fontSize: 10 }}>MCP TOOL</th>
              <th style={{ textAlign: 'left', padding: '8px 12px', color: 'var(--cp-text-muted)', fontWeight: 600, fontSize: 10 }}>DESCRIPTION</th>
            </tr>
          </thead>
          <tbody>
            {[
              { cmd: 'cipherpay_create_invoice', desc: 'Create an invoice (product name, amount, currency)' },
              { cmd: 'cipherpay_check_invoice', desc: 'Check invoice status, received amount, txid' },
              { cmd: 'cipherpay_balance', desc: 'Merchant stats: total ZEC received, confirmed count' },
            ].map(c => (
              <tr key={c.cmd} style={{ borderBottom: '1px solid var(--cp-border)' }}>
                <td style={{ padding: '8px 12px' }}><Code>{c.cmd}</Code></td>
                <td style={{ padding: '8px 12px', color: 'var(--cp-text-dim)' }}>{c.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SectionDivider />

      <SectionTitle>Links</SectionTitle>
      <div style={{ fontSize: 11, lineHeight: 2.2, color: 'var(--cp-text-dim)' }}>
        <a href="https://zipher.to" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cp-cyan)', textDecoration: 'underline' }}>zipher.to</a> — product page &amp; download<br />
        <a href="https://www.npmjs.com/package/@cipherpay/zipher-cli" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cp-cyan)', textDecoration: 'underline' }}>@cipherpay/zipher-cli on npm</a><br />
        <a href="https://github.com/atmospherelabs-dev/zipher-app" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cp-cyan)', textDecoration: 'underline' }}>Source on GitHub</a>
      </div>
    </>
  );
}
