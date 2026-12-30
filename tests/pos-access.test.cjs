const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const file = path.resolve(__dirname, '../app/[locale]/pos/access.ts');
const m = new Module(file, module);
m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, file);
const { facesCustomer, needsSettling } = m.exports;

const sale = (status, receivedZatoshis = 0) => ({ status, receivedZatoshis });

test('an open sale that can show a code counts as handed to the customer', () => {
  for (const status of ['pending', 'underpaid']) assert.equal(facesCustomer(sale(status)), true, status);
  for (const status of ['detected', 'expired', 'confirmed', 'refunded']) assert.equal(facesCustomer(sale(status)), false, status);
});

test('only a closed sale that received money has to be settled by staff', () => {
  assert.equal(needsSettling(sale('expired', 1)), true);
  assert.equal(needsSettling(sale('expired')), false);
  for (const status of ['pending', 'underpaid', 'detected', 'confirmed']) assert.equal(needsSettling(sale(status, 1)), false, status);
});
