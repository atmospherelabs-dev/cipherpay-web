import type { Product } from './api';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  currency: string;
  qty: number;
}

// The first item fixes the sale currency. Only use an explicit matching
// price on later products. Never reinterpret an amount as another currency.
export function registerPrice(product: Product, currency?: string) {
  const prices = (product.prices || []).filter(p =>
    p.active === 1 && p.price_type !== 'recurring' && (!currency || currency === p.currency)
  );
  return prices.find(p => p.id === product.default_price_id) ?? prices[0] ?? null;
}

export function addProduct(cart: CartItem[], product: Product): CartItem[] {
  const price = registerPrice(product, cart[0]?.currency);
  if (!price) return cart;
  if (cart.some(item => item.productId === product.id)) {
    return cart.map(item => item.productId === product.id ? { ...item, qty: item.qty + 1 } : item);
  }
  return [...cart, {
    productId: product.id, name: product.name, price: price.unit_amount,
    currency: price.currency, qty: 1,
  }];
}

export function saleRequest(cart: CartItem[], tip: number) {
  const currency = cart[0]?.currency;
  if (!currency || cart.some(item => item.currency !== currency)) return null;
  if (!Number.isFinite(tip) || tip < 0) return null;
  const amount = Math.round((cart.reduce((sum, item) => sum + item.price * item.qty, 0) + tip) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { currency, amount, product_name: cart.map(i => `${i.qty}x ${i.name}`).join(', ') };
}
