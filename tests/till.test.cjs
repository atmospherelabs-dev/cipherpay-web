const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

function load(name, mocks = {}) {
  const file = path.resolve(__dirname, '../lib', name);
  const m = new Module(file, module);
  m.require = id => mocks[id] ?? require(id);
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, file);
  return m.exports;
}
const { storeOrigin, saleAmount, saleId } = load('lightspeed.ts');
const { openInvoice, tillApi } = load('till.ts', { './config': { API_URL: 'https://api.test' } });

test('only Lightspeed stores are told about a payment', () => {
  assert.equal(storeOrigin('shop.retail.lightspeed.app', false), 'https://shop.retail.lightspeed.app');
  assert.equal(storeOrigin('https://Shop.vendhq.com/', false), 'https://shop.vendhq.com');
  for (const bad of [undefined, '', '*', 'retail.lightspeed.app', 'evil.com', 'shop.retail.lightspeed.app.evil.com',
    'evil.com/shop.retail.lightspeed.app', 'http://shop.vendhq.com', 'shop.vendhq.com:8443', 'a@shop.vendhq.com', 'http://localhost:1']) {
    assert.equal(storeOrigin(bad, false), null, String(bad));
  }
});

test('amounts are read whole or not at all', () => {
  for (const [text, value] of [['10', 10], ['10.0', 10], ['10.00', 10], ['50.25', 50.25], ['-5.00', -5], ['0', 0]]) assert.equal(saleAmount(text), value);
  for (const bad of [undefined, '', '1,000.00', '12abc', '1e3', 'NaN', '$5']) assert.equal(saleAmount(bad), null, String(bad));
});

test('the sale id is taken only from a well-formed answer', () => {
  assert.equal(saleId('{"register_sale":{"id":"0242ac12-0012"}}'), '0242ac12-0012');
  assert.equal(saleId({ register_sale: { id: 'a1' } }), 'a1');
  for (const bad of ['', 'x', '{}', 'null', '{"register_sale":{"id":7}}', '{"register_sale":{"id":"a b"}}', undefined]) assert.equal(saleId(bad), null);
});

/** Answers like the API: one invoice per key. */
function fakeApi(statuses = {}) {
  const made = new Map();
  return {
    made,
    create: async (amount, reference, key) => {
      const isNew = !made.has(key);
      if (isNew) made.set(key, { invoice_id: `i${made.size}`, status: 'pending', amount, received_zatoshis: 0, late_zatoshis: 0 });
      const invoice = made.get(key);
      return { isNew, invoice: { ...invoice, status: statuses[invoice.invoice_id] ?? invoice.status } };
    },
  };
}
const sale = { amount: 5, reference: 's', key: 's' };

test('a window opened again takes up an open or paid invoice', async () => {
  for (const status of ['pending', 'underpaid', 'detected', 'confirmed']) {
    const statuses = {};
    const api = fakeApi(statuses);
    const first = await openInvoice(api, sale);
    statuses[first.invoice.invoice_id] = status;
    const again = await openInvoice(api, sale);
    assert.deepEqual([again.invoice.invoice_id, again.isNew, api.made.size], [first.invoice.invoice_id, false, 1], status);
  }
});

test('a closed invoice is replaced, and another amount is another payment', async () => {
  const statuses = {};
  const api = fakeApi(statuses);
  statuses[(await openInvoice(api, sale)).invoice.invoice_id] = 'expired';
  const second = await openInvoice(api, sale);
  assert.deepEqual([second.attempt, second.isNew], [1, true]);
  statuses[second.invoice.invoice_id] = 'refunded';
  assert.equal((await openInvoice(api, sale)).attempt, 2);
  assert.equal((await openInvoice(api, { ...sale, amount: 6 })).attempt, 0);
});

test('a closed invoice that money arrived for is shown before it is replaced', async () => {
  for (const field of ['received_zatoshis', 'late_zatoshis']) {
    const statuses = {};
    const api = fakeApi(statuses);
    const { invoice } = await openInvoice(api, sale);
    statuses[invoice.invoice_id] = 'expired';
    api.made.get('s:5:0')[field] = 4;
    const again = await openInvoice(api, sale);
    assert.deepEqual([again.invoice.invoice_id, again.isNew], [invoice.invoice_id, false], field);
    assert.equal((await openInvoice(api, sale, again.attempt + 1)).isNew, true);
  }
});

test('a refused cancel returns the invoice, and other failures throw', async () => {
  const answers = [];
  global.fetch = async () => { const [status, body] = answers.shift(); return { status, json: async () => body }; };
  const api = tillApi('cpay_reg_x');
  answers.push([409, { invoice_id: 'i', status: 'detected' }]);
  assert.equal((await api.cancel('i')).status, 'detected');
  answers.push([500, { error: 'no' }]);
  await assert.rejects(api.cancel('i'), /no/);
  answers.push([200, { invoice_id: 'i', status: 'pending' }]);
  assert.equal((await api.create(5, null, 'k')).isNew, false);
});
