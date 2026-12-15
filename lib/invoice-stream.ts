import type { Invoice } from './api';

type InvoiceUpdate = {
  status: Exclude<Invoice['status'], 'draft'>;
  txid?: string | null;
  price_zatoshis?: number;
  received_zatoshis?: number;
};

const watching = new Set(['pending', 'underpaid', 'detected']);
const terminal = new Set(['confirmed', 'expired', 'refunded']);

export function needsInvoiceStream(status: Invoice['status']) {
  return watching.has(status);
}

// Keep EventSource's reconnect behavior. A reconnect replays the current
// invoice, and a dropped payment can return to pending before confirmation.
export function followInvoice(source: EventSource, onUpdate: (update: InvoiceUpdate) => void) {
  let active = true;
  function close() {
    if (!active) return;
    active = false;
    source.removeEventListener('status', statusChanged);
    source.close();
  }
  function statusChanged(event: MessageEvent) {
    if (!active) return;
    let update: InvoiceUpdate;
    try {
      update = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!update || !(watching.has(update.status) || terminal.has(update.status))) return;
    if (terminal.has(update.status)) close();
    onUpdate(update);
  }
  source.addEventListener('status', statusChanged);
  return close;
}
