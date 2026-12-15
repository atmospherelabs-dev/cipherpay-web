const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
function load(file, overrides = {}) {
  const filename = path.resolve(__dirname, '..', file);
  const m = new Module(filename, module);
  m.filename = filename;
  m.paths = module.paths;
  const defaultRequire = m.require.bind(m);
  m.require = name => Object.hasOwn(overrides, name) ? overrides[name] : defaultRequire(name);
  m._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText, filename);
  return m.exports;
}
const { addProduct, registerPrice, saleRequest } = load('lib/register.ts');
const price = (currency, unit_amount, extra) => ({ id: currency, currency, unit_amount, active: 1, price_type: 'one_time', ...extra });
const coffee = { id: 'coffee', name: 'Coffee', prices: [price('EUR', 3.9)] };
const tea = { id: 'tea', name: 'Tea', prices: [price('USD', 6)] };

test('only active, one-time prices can set a currency', () => {
  const hidden = [price('USD', 1, { active: 0 }), price('EUR', 1, { price_type: 'recurring' })];
  assert.equal(registerPrice({ prices: hidden }), null);
  assert.equal(registerPrice({ default_price_id: 'USD', prices: [...hidden, price('CAD', 4)] }).currency, 'CAD');
});

test('reject mixed sales in both orders, including bypass of catalog UI', () => {
  for (const [first, second] of [[coffee, tea], [tea, coffee]]) {
    const cart = addProduct([], first);
    assert.equal(addProduct(cart, second), cart);
    assert.equal(saleRequest(cart.concat(addProduct([], second)), 0), null);
  }
});

test('prefer the default price until the first item locks the currency', () => {
  const cake = { id: 'cake', name: 'Cake', default_price_id: 'USD', prices: [price('EUR', 4.2), price('USD', 6)] };
  assert.equal(addProduct([], cake)[0].price, 6);
  const cart = addProduct(addProduct(addProduct([], coffee), cake), coffee);
  assert.deepEqual(saleRequest(cart, 1.1), { currency: 'EUR', amount: 13.1, product_name: '2x Coffee, 1x Cake' });
  assert.equal(saleRequest([], 1), null);
  assert.equal(saleRequest(cart, -1), null);
  assert.equal(saleRequest(cart, NaN), null);
});

const { followInvoice, needsInvoiceStream } = load('lib/invoice-stream.ts');
test('detection is reversible and never stops the confirmation stream', () => {
  const events = new EventTarget();
  let closes = 0;
  events.close = () => { closes++; };
  const seen = [];
  const close = followInvoice(events, event => seen.push(event.status));
  const emit = data => events.dispatchEvent(new MessageEvent('status', { data }));
  emit('malformed');
  emit('null');
  emit('{"status":"paid"}');
  for (const status of ['pending', 'underpaid', 'detected', 'pending', 'detected']) {
    assert.equal(needsInvoiceStream(status), true);
    emit(JSON.stringify({ status }));
    assert.equal(closes, 0);
  }
  emit('{"status":"confirmed"}');
  emit('{"status":"pending"}');
  close();
  assert.equal(closes, 1);
  assert.deepEqual(seen, ['pending', 'underpaid', 'detected', 'pending', 'detected', 'confirmed']);
});

test('expired, refunded and abandoned invoices stop listening', () => {
  for (const status of ['expired', 'refunded', null]) {
    const events = new EventTarget();
    let closed = false;
    events.close = () => { closed = true; };
    const seen = [];
    const stop = followInvoice(events, update => seen.push(update.status));
    if (status) events.dispatchEvent(new MessageEvent('status', { data: JSON.stringify({ status }) }));
    else stop();
    events.dispatchEvent(new MessageEvent('status', { data: '{"status":"confirmed"}' }));
    assert.equal(closed, true);
    assert.deepEqual(seen, status ? [status] : []);
  }
});

const { assets, coffee: sampleOrder, demoQuote, readWalletFragment, walletFragment } = load('lib/demo-sale.ts');

test('checkout demo changes the debit while keeping the same shielded settlement', () => {
  assert.deepEqual(demoQuote(sampleOrder, 'ZEC'), { spend: '0.01000000', zec: '0.01000000' });
  assert.deepEqual(demoQuote(sampleOrder, 'USDC'), { spend: '5.50', zec: '0.01000000' });
  assert.deepEqual(demoQuote(sampleOrder, 'BTC'), { spend: '0.00005500', zec: '0.01000000' });
  assert.equal(demoQuote({ cents: 1100, currency: 'USD' }, 'ZEC').spend, '0.02000000');
  for (const asset of assets) {
    const tiny = demoQuote({ cents: 1, currency: 'NGN' }, asset);
    assert.ok(tiny.spend.startsWith('<') || Number(tiny.spend) > 0);
  }
});

test('scanning transfers the example amount and asset only', () => {
  const sale = { cents: 1599, currency: 'USD', label: 'private order note' };
  const hash = walletFragment(sale, 'BTC');
  assert.equal(hash, '#wallet=USD.1599.BTC.custom');
  assert.deepEqual(readWalletFragment(hash), { order: { cents: 1599, currency: 'USD' }, asset: 'BTC' });
  assert.equal(readWalletFragment(walletFragment(sampleOrder, 'ZEC')).order, sampleOrder);
  for (const bad of ['#wallet=EUR.0.ZEC.custom', '#wallet=BAD.1.BTC.coffee',
    '#wallet=USD.123456789012345.BTC.custom', '#wallet=EUR.500.ZEC.custom&to=abc',
    '#wallet=USD.100.FAKE.custom', '#wallet=EUR.500.ZEC.https://example.com']) {
    assert.equal(readWalletFragment(bad), null);
  }
});

test('checkout demo labels and interpolation parameters match in every locale', () => {
  const labels = lang => require('../messages/' + lang + '/pos.json').demo;
  const placeholders = value => value.match(/\{\w+\}/g) || [];
  const en = labels('en');
  for (const lang of ['es', 'pt', 'ar']) {
    const messages = labels(lang);
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(en).sort());
    for (const key of Object.keys(en)) assert.deepEqual(placeholders(messages[key]), placeholders(en[key]));
  }
});
