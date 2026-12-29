/**
 * Lightspeed Retail (X-Series) opens a payment type's gateway page in its pay screen with
 * `amount`, `origin` and `register_id`, and talks to it with window messages.
 * Message formats: https://github.com/vend/peg/blob/master/assets/js/pay.js
 */

const HOST = /^[a-z0-9-]+\.(retail\.lightspeed\.app|vendhq\.com)$/;

/** The store's origin, or null if it is not a Lightspeed store. Only this origin is ever told about a payment. */
export function storeOrigin(value: string | undefined, dev = process.env.NODE_ENV === 'development'): string | null {
  if (!value) return null;
  if (dev && /^http:\/\/localhost:\d+$/.test(value)) return value;
  const host = value.toLowerCase().replace(/^https:\/\//, '').replace(/\/$/, '');
  return HOST.test(host) ? `https://${host}` : null;
}

/** What to charge. Null for anything that is not a plain amount; refunds are negative. */
export function saleAmount(value: string | undefined): number | null {
  return value && /^-?\d{1,9}(\.\d+)?$/.test(value) ? Number(value) : null;
}

/** The sale id in Lightspeed's answer to a DATA step. */
export function saleId(message: unknown): string | null {
  try {
    const data = typeof message === 'string' ? JSON.parse(message) : message;
    const id = data?.register_sale?.id;
    return typeof id === 'string' && /^[\w-]{1,64}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type Step =
  | { step: 'SETUP'; setup: { enable_close: boolean } }
  | { step: 'DATA' }
  | { step: 'DECLINE' }
  | { step: 'ACCEPT'; transaction_id: string; receipt_html_extra: string };

const till = () => window.opener ?? window.parent;

export function send(origin: string, step: Step) {
  till().postMessage(JSON.stringify(step), origin);
}

/** Asks Lightspeed which sale is being paid, more than once in case it was not ready. Null if it does not say within `wait` ms. */
export function askSaleId(origin: string, wait = 10_000): Promise<string | null> {
  return new Promise(resolve => {
    const done = (id: string | null) => {
      clearTimeout(timer);
      clearInterval(again);
      window.removeEventListener('message', listen);
      resolve(id);
    };
    const listen = (event: MessageEvent) => {
      const id = event.origin === origin && event.source === till() ? saleId(event.data) : null;
      if (id) done(id);
    };
    const timer = setTimeout(done, wait, null);
    const again = setInterval(send, 2500, origin, { step: 'DATA' });
    window.addEventListener('message', listen);
    send(origin, { step: 'DATA' });
  });
}
