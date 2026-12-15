'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { api, type Product, type CreateInvoiceResponse } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { followInvoice } from '@/lib/invoice-stream';
import { saleRequest, type CartItem } from '@/lib/register';
import { PinLock } from './PinLock';
import { Catalog } from './Catalog';
import { HandoffScreen } from './HandoffScreen';
import { TipScreen } from './TipScreen';
import { CustomKeypad } from './CustomKeypad';
import { QRCheckout } from './QRCheckout';
import { ReceiptScreen } from './ReceiptScreen';

export type POSScreen = 'pin' | 'catalog' | 'keypad' | 'handoff' | 'tip' | 'qr' | 'receipt';

export default function POSPage() {
  const t = useTranslations('pos');
  const { merchant } = useAuth();

  const [screen, setScreen] = useState<POSScreen>('pin');
  const [saleError, setSaleError] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tipAmount, setTipAmount] = useState(0);
  const [invoiceData, setInvoiceData] = useState<CreateInvoiceResponse | null>(null);
  const [invoiceStatus, setInvoiceStatus] = useState<string>('pending');
  const [merchantName, setMerchantName] = useState('');
  const [posAuthenticated, setPosAuthenticated] = useState(false);
  const stopWatching = useRef<(() => void) | null>(null);

  const loadProducts = useCallback(async () => {
    try {
      const prods = await api.listProducts();
      setProducts(prods.filter(p =>
        p.active === 1 &&
        !(p.prices || []).every(pr => pr.price_type === 'recurring')
      ));
    } catch { /* POS gracefully handles empty catalog */ }
  }, []);

  useEffect(() => {
    if (posAuthenticated) loadProducts();
  }, [posAuthenticated, loadProducts]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (merchant?.name) setMerchantName(merchant.name);
  }, [merchant]);

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartCurrency = cart.length > 0 ? cart[0].currency : 'EUR';

  const handlePinSuccess = () => {
    setPosAuthenticated(true);
    setScreen('catalog');
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    setTipAmount(0);
    setSaleError(false);
    setScreen('handoff');
  };

  const handleTipDone = async (tip: number) => {
    setTipAmount(tip);
    const request = saleRequest(cart, tip);
    if (!request) {
      setSaleError(true);
      setScreen('catalog');
      return;
    }
    try {
      const resp = await api.createInvoice(request);
      setInvoiceData(resp);
      setInvoiceStatus('pending');
      setScreen('qr');
    } catch {
      setSaleError(true);
      setScreen('catalog');
    }
  };

  const handleCustomAmount = async (amount: number, currency: string, note: string) => {
    setTipAmount(0);
    setCart([{ productId: '__custom', name: note || t('customSale'), price: amount, currency, qty: 1 }]);
    setSaleError(false);
    setScreen('handoff');
  };

  const startSSE = useCallback((invoiceId: string) => {
    stopWatching.current?.();
    const stop = followInvoice(api.streamInvoice(invoiceId), ({ status }) => {
      setInvoiceStatus(status);
      if (status === 'confirmed') setScreen('receipt');
    });
    stopWatching.current = stop;
    return () => {
      stop();
      if (stopWatching.current === stop) stopWatching.current = null;
    };
  }, []);

  const handleCancelQR = () => {
    stopWatching.current?.();
    if (invoiceData) {
      api.cancelInvoice(invoiceData.invoice_id).catch(() => {});
    }
    setInvoiceData(null);
    setInvoiceStatus('pending');
    setScreen('catalog');
  };

  const handleNewSale = () => {
    setCart([]);
    setTipAmount(0);
    setInvoiceData(null);
    setInvoiceStatus('pending');
    setScreen('catalog');
  };

  const handleLock = () => {
    setPosAuthenticated(false);
    setScreen('pin');
  };

  return (
    <div className="pos-app">
      {screen === 'pin' && (
        <PinLock
          merchantName={merchantName}
          merchantId={merchant?.id}
          onSuccess={handlePinSuccess}
          onDashboardAuth={merchant ? handlePinSuccess : undefined}
        />
      )}
      {screen === 'catalog' && (
        <Catalog
          saleError={saleError}
          products={products}
          cart={cart}
          setCart={setCart}
          onCheckout={handleCheckout}
          onCustomAmount={() => setScreen('keypad')}
          onLock={handleLock}
          merchantName={merchantName}
        />
      )}
      {screen === 'keypad' && (
        <CustomKeypad
          onSubmit={handleCustomAmount}
          onBack={() => setScreen('catalog')}
        />
      )}
      {screen === 'handoff' && (
        <HandoffScreen onReady={() => setScreen('tip')} onCancel={() => setScreen('catalog')} />
      )}
      {screen === 'tip' && (
        <TipScreen
          subtotal={cartTotal}
          currency={cartCurrency}
          onDone={handleTipDone}
          onCancel={() => { setScreen('catalog'); }}
        />
      )}
      {screen === 'qr' && invoiceData && (
        <QRCheckout
          invoice={invoiceData}
          status={invoiceStatus}
          onCancel={handleCancelQR}
          onNewSale={handleNewSale}
          startSSE={startSSE}
          tipAmount={tipAmount}
        />
      )}
      {screen === 'receipt' && invoiceData && (
        <ReceiptScreen
          invoice={invoiceData}
          tipAmount={tipAmount}
          merchantName={merchantName}
          onNewSale={handleNewSale}
        />
      )}
    </div>
  );
}
