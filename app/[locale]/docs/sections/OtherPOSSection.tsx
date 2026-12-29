'use client';

import { Step, Callout, SectionDivider, Paragraph, SectionTitle, Strong, Code, CodeBlock } from '../components/DocComponents';

export default function OtherPOSSection() {
  return (
    <>
      <Paragraph>
        Take Zcash inside a point-of-sale system you already use. The till shows a QR code for the sale, waits for
        the payment to confirm, then finishes the sale. Payments go straight to your wallet.
      </Paragraph>

      <SectionTitle>Connect a till</SectionTitle>
      <Paragraph>
        In Dashboard → Sell → POS → <Strong>Tills in other systems</Strong>, connect a till and choose the system,
        the currency of the store, and when a sale counts as paid. The currency must match the one the store sells in.
      </Paragraph>
      <Paragraph>
        A till&apos;s token can only create, read and cancel its own payments. It cannot open your dashboard, read other
        payments or change settings. Remove the till in the dashboard if a device is lost.
      </Paragraph>

      <SectionDivider />

      <SectionTitle>Lightspeed Retail (X-Series)</SectionTitle>
      <Step n={1} title="Copy the gateway URL">
        <Paragraph>Connect a till with the system set to Lightspeed Retail (X-Series), and copy the URL it shows.</Paragraph>
      </Step>
      <Step n={2} title="Add a payment type in Lightspeed">
        <Paragraph>
          Go to Setup → Payment Types → Add Payment Type and choose Credit Card. Name it <Strong>Zcash</Strong>, then
          edit it and paste the URL into the <Strong>Gateway</Strong> field.
        </Paragraph>
      </Step>
      <Step n={3} title="Make a small test sale">
        <Paragraph>
          Sell a cheap item, choose Pay, then Zcash. The code appears in the pay screen. When the payment confirms,
          Lightspeed finishes the sale and the receipt shows the ZEC amount and the CipherPay reference.
        </Paragraph>
      </Step>
      <Callout type="info">
        Lightspeed has not reviewed or certified this integration. Check with Lightspeed that your plan and agreement
        allow a payment type with your own gateway.
      </Callout>

      <SectionDivider />

      <SectionTitle>Odoo Point of Sale</SectionTitle>
      <Paragraph>
        For Odoo 19 on Odoo.sh or your own server. Odoo Online does not allow custom modules.
      </Paragraph>
      <Step n={1} title="Install the add-on">
        <Paragraph>
          Add <Code>pos_cipherpay</Code> from <Code>github.com/atmospherelabs-dev/cipherpay-odoo</Code> to your add-ons
          folder, update the apps list and install it.
        </Paragraph>
      </Step>
      <Step n={2} title="Create the payment method">
        <Paragraph>
          Connect a till with the system set to Odoo and copy its token. In Odoo, go to Point of Sale → Configuration →
          Payment Methods, create <Strong>Zcash</Strong> with a bank journal, choose Terminal, then CipherPay, and paste
          the token. Add the method to your point of sale.
        </Paragraph>
      </Step>
      <Step n={3} title="Make a small test sale">
        <Paragraph>The code appears on the till and on the customer display. The payment is recorded once it confirms.</Paragraph>
      </Step>

      <SectionDivider />

      <SectionTitle>WooCommerce POS (WCPOS)</SectionTitle>
      <Paragraph>
        Uses the CipherPay plugin for WooCommerce, version 1.1.0 or later, with the API key it already has. No register
        token is needed. WCPOS needs its Pro version for payment methods other than cash and card.
      </Paragraph>
      <Step n={1} title="Turn on the payment method">
        <Paragraph>
          Set up CipherPay in WooCommerce, then enable it in the WCPOS checkout settings.
        </Paragraph>
      </Step>
      <Step n={2} title="Make a small test sale">
        <Paragraph>Choose CipherPay at checkout. The till shows the code and completes the order once the payment confirms.</Paragraph>
      </Step>

      <SectionDivider />

      <SectionTitle>If something interrupts a sale</SectionTitle>
      <Paragraph>
        <Strong>The window was closed or left.</Strong> Open the same sale and choose Zcash again. The till picks up the
        same payment. In Lightspeed, if it is already confirmed, staff choose whether to use it or take a new one.
      </Paragraph>
      <Paragraph>
        <Strong>The customer paid too little.</Strong> The till shows what is left to pay. If the customer does not pay the
        rest in time, the till says so before it charges again, and the payment appears under Needs attention in the dashboard.
      </Paragraph>
      <Paragraph>
        <Strong>The customer paid after the sale was canceled or the code expired.</Strong> The payment is not counted.
        It appears under Needs attention, and a <Code>late_payment</Code> webhook is sent.
      </Paragraph>
      <Paragraph>
        <Strong>Refunds.</Strong> CipherPay cannot send money from your wallet. Send the refund yourself and record it in
        the dashboard.
      </Paragraph>

      <SectionDivider />

      <SectionTitle>Build your own</SectionTitle>
      <Paragraph>
        Any point-of-sale system that can call an API can use a register token. Create a payment, show its{' '}
        <Code>zcash_uri</Code> as a QR code, and finish the sale when <Code>status</Code> is <Code>confirmed</Code>.
      </Paragraph>
      <CodeBlock lang="bash" code={`curl -X POST https://api.cipherpay.app/api/register/invoices \\
  -H "Authorization: Bearer cpay_reg_..." \\
  -H "Idempotency-Key: sale-1042-attempt-1" \\
  -H "Content-Type: application/json" \\
  -d '{"amount": 12.50, "reference": "1042"}'

curl https://api.cipherpay.app/api/register/invoices/INVOICE_ID \\
  -H "Authorization: Bearer cpay_reg_..."

curl -X POST https://api.cipherpay.app/api/register/invoices/INVOICE_ID/cancel \\
  -H "Authorization: Bearer cpay_reg_..."`} />
      <Paragraph>
        Repeat a request with the same <Code>Idempotency-Key</Code> to get the same payment back, and use a new key for
        each new attempt. Canceling answers 409 with the payment if money arrived first: show it instead of closing the sale.
      </Paragraph>
    </>
  );
}
