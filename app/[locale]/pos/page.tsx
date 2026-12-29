'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { api, ApiError, type Product, type CreateInvoiceResponse, type Invoice } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { API_URL } from '@/lib/config';
import { PinLock } from './PinLock';
import { Catalog } from './Catalog';
import { HandoffScreen } from './HandoffScreen';
import { TipScreen } from './TipScreen';
import { CustomKeypad } from './CustomKeypad';
import { QRCheckout } from './QRCheckout';
import { ReceiptScreen } from './ReceiptScreen';
import { facesCustomer, needsSettling } from './access';
import { cents, counterPrice } from './money';
import '../dashboard/dashboard.css';
import './pos.css';

type POSScreen = 'pin' | 'catalog' | 'keypad' | 'handoff' | 'tip' | 'sale';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  currency: string;
  qty: number;
}

/** A sale whose payment request exists. It stays open until its payment confirms. */
export interface Sale {
  invoice: CreateInvoiceResponse;
  /** When the code expires, by this device's clock. */
  deadline: number;
  cart: CartItem[];
  tip: number;
  status: string;
  receivedZatoshis: number;
}

/** The API takes 200 bytes, which a long sale would exceed. */
function saleName(cart: CartItem[]) {
  const name = cart.map(i => `${i.qty}x ${i.name}`).join(', ');
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  if (bytes(name) <= 200) return name;
  const chars = [...name];
  while (bytes(chars.join('')) > 197) chars.pop();
  return `${chars.join('')}…`;
}

const arrived = (inv: Invoice) => (inv.received_zatoshis ?? 0) + (inv.late_zatoshis ?? 0);

type OnStatus = (id: string, status: string, received: number) => void;

/**
 * Follows one payment, also while staff ring up the next sale. It asks as well as listens: the
 * stream may be cut, and a payment sent at the last moment can arrive after the code expired.
 */
function SaleWatcher({ id, onStatus }: { id: string; onStatus: OnStatus }) {
  useEffect(() => {
    const es = new EventSource(`${API_URL}/api/invoices/${id}/stream`, { withCredentials: true });
    const poll = setInterval(() => {
      api.getInvoice(id).then(inv => onStatus(id, inv.status, arrived(inv))).catch(() => {});
    }, 10_000);
    es.addEventListener('status', (event) => {
      try {
        const data = JSON.parse(event.data);
        onStatus(id, data.status, data.received_zatoshis || 0);
        if (data.status === 'confirmed' || data.status === 'expired') es.close();
        if (data.status === 'confirmed') clearInterval(poll);
      } catch { /* ignore */ }
    });
    return () => { es.close(); clearInterval(poll); };
  }, [id, onStatus]);
  return null;
}

const ORDER = ['pending', 'underpaid', 'detected', 'expired', 'confirmed', 'refunded'];

/** The stream and the answers to questions can overtake each other. A payment only moves forward. */
function withStatus(sale: Sale, status: string, received: number): Sale {
  const step = ORDER.indexOf(status) - ORDER.indexOf(sale.status);
  if (step < 0) return sale;
  return { ...sale, status, receivedZatoshis: step ? received : Math.max(received, sale.receivedZatoshis) };
}

export default function POSPage() {
  const t = useTranslations('pos');
  const { merchant } = useAuth();

  const [screen, setScreen] = useState<POSScreen>('pin');
  const [products, setProducts] = useState<Product[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  // Also readable between two requests of one action, when a payment may just have arrived.
  const latest = useRef<Sale[]>([]);
  const updateSales = useCallback((change: (sales: Sale[]) => Sale[]) => {
    latest.current = change(latest.current);
    setSales(latest.current);
  }, []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [posAuthenticated, setPosAuthenticated] = useState(false);
  // From "Charge" on, the customer may hold the register. Only the PIN gives it back to staff.
  const [withCustomer, setWithCustomer] = useState(false);
  const merchantName = merchant?.name || '';

  const loadProducts = useCallback(async () => {
    setLoadFailed(false);
    try {
      const prods = await api.listProducts();
      setProducts(prods.filter(p => p.active === 1 && counterPrice(p)));
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    if (posAuthenticated) loadProducts();
  }, [posAuthenticated, loadProducts]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const cartTotal = cents(cart.reduce((sum, item) => sum + item.price * item.qty, 0));
  const usualCurrency = useMemo(() => (products?.[0] && counterPrice(products[0])?.currency) || 'EUR', [products]);
  const currency = cart[0]?.currency ?? usualCurrency;
  const active = sales.find(s => s.invoice.invoice_id === activeId);

  const handlePinSuccess = () => {
    setPosAuthenticated(true);
    setWithCustomer(false);
    setScreen(active && needsSettling(active) ? 'sale' : 'catalog');
  };

  const handOver = () => {
    setWithCustomer(true);
    setScreen('handoff');
  };

  /** The only way back to the catalog, which also opens other customers' sales. */
  const leaveSale = () => setScreen(withCustomer ? 'pin' : 'catalog');

  const handleStatus = useCallback<OnStatus>((id, status, received) => {
    updateSales(prev => prev.map(s => s.invoice.invoice_id === id ? withStatus(s, status, received) : s));
  }, [updateSales]);

  /** Resolves to false when the payment request could not be made, so the screen can say so. */
  const charge = async (items: CartItem[], tip: number, replaces?: string) => {
    try {
      const invoice = await api.createInvoice({
        product_name: saleName(items),
        amount: cents(items.reduce((sum, i) => sum + i.price * i.qty, 0) + tip),
        currency: items[0].currency,
      });
      if (latest.current.some(s => s.invoice.invoice_id === replaces && s.receivedZatoshis > 0)) {
        // Money arrived for the old code in the meantime. Staff see that first, not this code.
        void api.cancelInvoice(invoice.invoice_id).catch(() => {});
        return true;
      }
      const secondsLeft = invoice.seconds_left ?? (new Date(invoice.expires_at).getTime() - Date.now()) / 1000;
      updateSales(prev => [
        ...prev.filter(s => s.invoice.invoice_id !== replaces),
        { invoice, deadline: Date.now() + secondsLeft * 1000, cart: items, tip, status: 'pending', receivedZatoshis: 0 },
      ]);
      setActiveId(invoice.invoice_id);
      setWithCustomer(true);
      // The cart already belongs to the next customer when an open sale gets a new code.
      if (!replaces) setCart([]);
      setScreen('sale');
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        if (!replaces) setCart(items);
        handleLock();
      }
      return false;
    }
  };

  const handleCustomAmount = (amount: number, itemCurrency: string, note: string) => {
    setCart(prev => [...prev, { productId: `custom-${Date.now()}`, name: note.trim() || t('customSale'), price: amount, currency: itemCurrency, qty: 1 }]);
    if (cart.length) setScreen('catalog');
    else handOver();
  };

  const closeSale = (restore: boolean) => {
    // Not over the next customer's cart, and not when part of it was already paid.
    if (restore && active && !cart.length && !active.receivedZatoshis) setCart(active.cart);
    updateSales(prev => prev.filter(s => s.invoice.invoice_id !== activeId));
    setActiveId(null);
    leaveSale();
  };

  /**
   * Makes sure the current code can no longer be paid. `kept` means a payment got there
   * first (the screen shows it once the status arrives), `failed` that nobody knows.
   */
  const closeCode = async (): Promise<'closed' | 'kept' | 'failed'> => {
    if (!active) return 'closed';
    if (!['pending', 'expired'].includes(active.status)) return 'kept';
    const { invoice_id: id } = active.invoice;
    try {
      if (active.status === 'pending') {
        // Refused with 400 when it is paid or already closed. The invoice says which.
        await api.cancelInvoice(id).catch(err => { if (!(err instanceof ApiError && err.status === 400)) throw err; });
      }
      const inv = await api.getInvoice(id);
      handleStatus(id, inv.status, arrived(inv));
      const sale = latest.current.find(s => s.invoice.invoice_id === id);
      return sale?.status === 'expired' && !sale.receivedZatoshis ? 'closed' : 'kept';
    } catch {
      return 'failed';
    }
  };

  const handleCancelSale = async () => {
    const unsettled = active && needsSettling(active);
    if (unsettled && withCustomer) {
      // The PIN brings staff back to this sale, so they see the money before it is closed.
      setScreen('pin');
      return true;
    }
    const result = unsettled ? 'closed' : await closeCode();
    if (result === 'closed') closeSale(true);
    return result !== 'failed';
  };

  /** The device's countdown can end before the server has seen a last-minute payment. */
  const handleNewCode = async () => {
    const result = await closeCode();
    return result === 'closed' && active ? charge(active.cart, active.tip, active.invoice.invoice_id) : result !== 'failed';
  };

  const handleNextSale = () => {
    setActiveId(null);
    leaveSale();
  };

  const handleLock = () => {
    setPosAuthenticated(false);
    setScreen('pin');
  };

  return (
    <div className="dash pos-app">
      {sales.map(s => <SaleWatcher key={s.invoice.invoice_id} id={s.invoice.invoice_id} onStatus={handleStatus} />)}

      {screen === 'pin' && (
        <PinLock
          merchantName={merchantName}
          merchantId={merchant?.id}
          withCustomer={withCustomer}
          onSuccess={handlePinSuccess}
          onDashboardAuth={merchant ? handlePinSuccess : undefined}
        />
      )}
      {screen === 'catalog' && (
        <Catalog
          products={products}
          loadFailed={loadFailed}
          onRetry={loadProducts}
          cart={cart}
          setCart={setCart}
          total={cartTotal}
          currency={currency}
          sales={sales}
          onOpenSale={(id) => {
            const sale = sales.find(s => s.invoice.invoice_id === id);
            setWithCustomer(!!sale && facesCustomer(sale));
            setActiveId(id);
            setScreen('sale');
          }}
          onCheckout={handOver}
          onCustomAmount={() => setScreen('keypad')}
          onLock={handleLock}
          merchantName={merchantName}
        />
      )}
      {screen === 'keypad' && (
        <CustomKeypad
          currency={currency}
          adding={cart.length > 0}
          onSubmit={handleCustomAmount}
          onBack={() => setScreen('catalog')}
        />
      )}
      {screen === 'handoff' && (
        <HandoffScreen onReady={() => setScreen('tip')} onCancel={leaveSale} />
      )}
      {screen === 'tip' && (
        <TipScreen
          subtotal={cartTotal}
          currency={currency}
          onDone={(tip) => charge(cart, tip)}
          onCancel={leaveSale}
        />
      )}
      {screen === 'sale' && active && (active.status === 'confirmed' ? (
        <ReceiptScreen sale={active} merchantName={merchantName} onNewSale={() => closeSale(false)} />
      ) : (
        <QRCheckout
          key={active.invoice.invoice_id}
          sale={active}
          onCancel={handleCancelSale}
          onNewCode={handleNewCode}
          onNextSale={handleNextSale}
        />
      ))}
    </div>
  );
}
