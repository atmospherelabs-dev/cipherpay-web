// Deterministic examples for the checkout demo only. Never fetch a provider
// quote, create an invoice or serialize a payment URI from this module.
export const assets = ['ZEC', 'USDC', 'BTC'] as const;
export type DemoAsset = typeof assets[number];
export type DemoOrder = { cents: number; currency: string; label?: string };
export const coffee: DemoOrder = { cents: 500, currency: 'EUR' };

// Example prices of one ZEC in hundredths of the selected display currency.
const perZec: Record<string, number> = {
  EUR: 50000, USD: 55000, BRL: 300000, GBP: 45000, CAD: 75000, JPY: 8000000,
  MXN: 1100000, ARS: 75000000, NGN: 80000000, CHF: 44000, INR: 4600000,
};

export function demoQuote(order: DemoOrder, asset: DemoAsset) {
  const scale = perZec[order.currency];
  if (!Number.isSafeInteger(order.cents) || order.cents <= 0 || !Number.isSafeInteger(scale)) {
    throw new Error('Invalid demo order');
  }
  // Sample equivalents for one ZEC. Use integer arithmetic for the displayed amounts.
  function units(perCoin: number, precision: number) {
    const raw = BigInt(order.cents) * BigInt(perCoin);
    const value = (raw + BigInt(Math.floor(scale / 2))) / BigInt(scale);
    const digits = value.toString().padStart(precision + 1, '0');
    if (value === BigInt(0)) return '<0.' + '0'.repeat(precision - 1) + '1';
    return digits.slice(0, -precision) + '.' + digits.slice(-precision);
  }
  const zec = units(100_000_000, 8);
  const spend = asset === 'USDC' ? units(550_000_000, 6).replace(/(\.\d{2}\d*?)0+$/, '$1')
    : asset === 'BTC' ? units(550_000, 8) : zec;
  return { zec, spend };
}

// The fragment contains only the sample amount and selected asset. A scan
// opens its own local simulation. Never put free-form order notes in a URL.
export function walletFragment(order: DemoOrder, asset: DemoAsset) {
  return '#wallet=' + [order.currency, order.cents, asset, order === coffee ? 'coffee' : 'custom'].join('.');
}

export function readWalletFragment(hash: string) {
  const match = /^#wallet=([A-Z]{3})\.([1-9]\d{0,13})\.(ZEC|USDC|BTC)\.(coffee|custom)$/.exec(hash);
  if (!match || !Object.hasOwn(perZec, match[1])) return null;
  const [, currency, cents, asset, kind] = match;
  const order = kind === 'coffee' && currency === coffee.currency && Number(cents) === coffee.cents
    ? coffee : { currency, cents: Number(cents) };
  return { order, asset: asset as DemoAsset };
}
