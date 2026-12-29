import { API_URL } from './config';

/** An invoice as a register token may see it. */
export interface TillInvoice {
  invoice_id: string;
  status: string;
  amount: number;
  currency: string;
  price_zatoshis: number;
  received_zatoshis: number;
  /** Arrived after the invoice closed. It never counts as paid. */
  late_zatoshis: number;
  payment_address: string;
  memo_code: string;
  zcash_uri: string;
  /** Until the code expires, by the server's clock. */
  seconds_left: number;
}

export class TillError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** The API as seen by one till. Its token can only make, read and cancel its own invoices. */
export function tillApi(token: string) {
  const call = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${API_URL}/api/register${path}`, {
      ...init,
      // A request that hangs would hold up everything after it.
      signal: AbortSignal.timeout(15_000),
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
    });
    // An answer that broke off is not an invoice.
    const body = await res.json().catch(e => { if (res.ok) throw e; return {}; });
    return { status: res.status, body };
  };
  const invoice = ({ status, body }: { status: number; body: TillInvoice & { error?: string } }) => {
    if (status >= 300) throw new TillError(body.error || `Request failed: ${status}`, status);
    return body as TillInvoice;
  };
  const path = (id: string) => `/invoices/${encodeURIComponent(id)}`;
  return {
    get: async (id: string) => invoice(await call(path(id))),
    /** Every invoice this till made for a sale, newest first. */
    forSale: async (reference: string) => {
      const { status, body } = await call(`/invoices?reference=${encodeURIComponent(reference)}`);
      if (status !== 200) throw new TillError(body.error || `Request failed: ${status}`, status);
      return body.invoices as TillInvoice[];
    },
    /** `isNew` is false when the same key already made this invoice. */
    create: async (amount: number, reference: string | null, key: string) => {
      const res = await call('/invoices', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: JSON.stringify({ amount, reference }),
      });
      return { invoice: invoice(res), isNew: res.status === 201 };
    },
    /** Resolves to the invoice; it is `expired` only if it was really cancelled. */
    cancel: async (id: string) => {
      const res = await call(`${path(id)}/cancel`, { method: 'POST' });
      return invoice(res.status === 409 && res.body.invoice_id ? { ...res, status: 200 } : res);
    },
  };
}

export type TillApi = ReturnType<typeof tillApi>;

/** Whatever arrived for an invoice, in time or not. */
export const arrived = (invoice: TillInvoice) => invoice.received_zatoshis + invoice.late_zatoshis;

/**
 * The invoice for one attempt to pay a sale. The till's window may have been closed and
 * opened again, so an open or paid invoice of the same sale and amount is taken up again.
 * A closed one is replaced, unless money arrived for it: staff have to see that first.
 */
export async function openInvoice(api: Pick<TillApi, 'create'>, sale: { amount: number; reference: string | null; key: string }, from = 0) {
  for (let attempt = from; attempt < from + 25; attempt++) {
    const { invoice, isNew } = await api.create(sale.amount, sale.reference, `${sale.key}:${sale.amount}:${attempt}`);
    const closed = invoice.status === 'refunded' || (invoice.status === 'expired' && !arrived(invoice));
    if (isNew || !closed) return { invoice, attempt, isNew };
  }
  throw new TillError('Too many attempts for this sale', 409);
}
