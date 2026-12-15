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
