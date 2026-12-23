'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Product } from '@/lib/api';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { counterPrice, money } from './money';
import type { CartItem, Sale } from './page';

interface CatalogProps {
  products: Product[] | null;
  loadFailed: boolean;
  onRetry: () => void;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  total: number;
  currency: string;
  sales: Sale[];
  onOpenSale: (id: string) => void;
  onCheckout: () => void;
  onCustomAmount: () => void;
  onLock: () => void;
  merchantName: string;
}

const category = (product: Product) => product.metadata?.category || '';

export function Catalog({
  products, loadFailed, onRetry, cart, setCart, total, currency, sales, onOpenSale, onCheckout, onCustomAmount, onLock, merchantName,
}: CatalogProps) {
  const t = useTranslations('pos.catalog');
  const tt = useTranslations('pos.tip');

  const [activeCategory, setActiveCategory] = useState('__all');
  const [cartOpen, setCartOpen] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = localStorage.getItem('cp_pos_favorites');
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch { return new Set(); }
  });

  const tabs = useMemo(() => [
    ['__all', t('all')],
    ...(favorites.size > 0 ? [['__favorites', t('favorites')]] : []),
    ...[...new Set((products ?? []).map(category).filter(Boolean))].sort().map(c => [c, c]),
  ], [products, favorites, t]);

  const shown = useMemo(() => (products ?? [])
    .filter(p => activeCategory === '__all' || (activeCategory === '__favorites' ? favorites.has(p.id) : category(p) === activeCategory))
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id))), [products, activeCategory, favorites]);

  const toggleFavorite = (productId: string) => {
    setFavorites(prev => {
      const next = new Set(prev);
      if (!next.delete(productId)) next.add(productId);
      try { localStorage.setItem('cp_pos_favorites', JSON.stringify([...next])); } catch {}
      return next;
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setBlocked(null);
    setCart(prev => prev.map(i => i.productId === productId ? { ...i, qty: i.qty + delta } : i).filter(i => i.qty > 0));
  };

  // One sale is one payment in one currency, so every item needs a price in it.
  const saleCurrency = cart[0]?.currency;
  const addToCart = (product: Product) => {
    if (cart.some(i => i.productId === product.id)) return updateQty(product.id, 1);
    const price = counterPrice(product, saleCurrency);
    if (!price) return setBlocked(product.name);
    setBlocked(null);
    setCart(prev => [...prev, { productId: product.id, name: product.name, price: price.unit_amount, currency: price.currency, qty: 1 }]);
  };

  const clear = () => { setCart([]); setBlocked(null); setCartOpen(false); };
  const count = cart.reduce((sum, i) => sum + i.qty, 0);

  return (
    <div className="pos-catalog">
      <header className="pos-header">
        <img src="/logo-mark.png" alt="" />
        <h1>{merchantName || 'CipherPay POS'}</h1>
        <ThemeToggle size={44} />
        <LanguageSwitcher size={44} />
        <button className="btn" onClick={onLock} aria-label={t('lock')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>{t('lock')}</span>
        </button>
      </header>

      <div className="pos-main">
        <main className="pos-shelf">
          {sales.length > 0 && (
            <div className="pos-open-sales" role="status">
              {sales.map(s => (
                <button key={s.invoice.invoice_id} onClick={() => onOpenSale(s.invoice.invoice_id)}>
                  <strong>{money(s.invoice.amount, s.invoice.currency)}</strong>
                  <span className="mono muted">{s.invoice.memo_code}</span>
                  <span className={`status-badge status-${s.status}`}>{s.status === 'confirmed' ? t('saleConfirmed') : t('saleWaiting')}</span>
                </button>
              ))}
            </div>
          )}

          {tabs.length > 1 && (
            <div className="pos-tabs">
              {tabs.map(([id, label]) => (
                <button key={id} className="pill" aria-pressed={activeCategory === id} onClick={() => setActiveCategory(id)}>{label}</button>
              ))}
            </div>
          )}

          {blocked && <p className="pos-notice" role="alert">{t('otherCurrency', { name: blocked, currency: saleCurrency ?? '' })}</p>}

          <div className="pos-grid">
            {shown.map(product => {
              const price = counterPrice(product, saleCurrency);
              const usual = price ?? counterPrice(product);
              const inCart = cart.find(i => i.productId === product.id);
              const isFav = favorites.has(product.id);
              return (
                <div key={product.id} className="pos-product" data-in-cart={inCart ? '' : undefined} data-off={price ? undefined : ''}>
                  <button className="pos-product-add" onClick={() => addToCart(product)}>
                    <span>{product.name}</span>
                    <strong>{usual && money(usual.unit_amount, usual.currency)}</strong>
                  </button>
                  <button className="pos-fav" aria-pressed={isFav} aria-label={`${isFav ? t('unfavorite') : t('favorite')}: ${product.name}`} onClick={() => toggleFavorite(product.id)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                    </svg>
                  </button>
                  {inCart && <span className="pos-count">{inCart.qty}</span>}
                </div>
              );
            })}
            <button className="pos-product pos-custom" onClick={onCustomAmount}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              {t('customAmount')}
            </button>
          </div>

          {loadFailed && !products ? (
            <p className="pos-empty">{t('loadFailed')} <button className="link" onClick={onRetry}>{t('retry')}</button></p>
          ) : !products ? (
            <p className="pos-empty">{t('loading')}</p>
          ) : products.length === 0 && <p className="pos-empty">{t('noProducts')}</p>}
        </main>

        <aside className="pos-cart" data-open={cartOpen && count > 0 ? '' : undefined}>
          <div className="pos-cart-head">
            <h2>{t('currentSale')}</h2>
            {count > 0 && <button className="link" onClick={clear}>{t('clearCart')}</button>}
          </div>

          <ul className="pos-cart-items">
            {cart.length === 0 && <li className="pos-empty">{t('emptyCart')}</li>}
            {cart.map(item => (
              <li key={item.productId}>
                <span className="pos-item-name">{item.name}</span>
                <span>{money(item.price * item.qty, item.currency)}</span>
                <span className="pos-qty">
                  <button className="btn" aria-label={t('less', { name: item.name })} onClick={() => updateQty(item.productId, -1)}>−</button>
                  <b>{item.qty}</b>
                  <button className="btn" aria-label={t('more', { name: item.name })} onClick={() => updateQty(item.productId, 1)}>+</button>
                </span>
              </li>
            ))}
          </ul>

          <div className="pos-cart-foot">
            <button className="pos-cart-toggle" aria-expanded={cartOpen} disabled={count === 0} onClick={() => setCartOpen(o => !o)}>
              <span>{t('items', { count })}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
            </button>
            <div className="pos-total"><span>{tt('total')}</span><strong>{money(total, currency)}</strong></div>
            <button className="btn-primary pos-big" disabled={cart.length === 0} onClick={onCheckout}>
              {cart.length === 0 ? t('addItems') : t('charge', { amount: money(total, currency) })}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
