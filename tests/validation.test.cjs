const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const file = path.resolve(__dirname, '../lib/validation.ts');
const m = new Module(file, module);
m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file);
const { validateZcashAddress } = m.exports;

test('refund addresses refuse Sapling and accept unified and transparent', () => {
  for (const addr of ['zs1qqqq', 'ZS1QQQQ', 'ztestsapling1qqqq']) {
    assert.match(validateZcashAddress(addr), /Sapling \(zs\) addresses can no longer receive ZEC/);
  }
  for (const addr of ['u1qqqq', 'utest1qqqq', 't1abc', 't3abc']) assert.equal(validateZcashAddress(addr), null);
  assert.match(validateZcashAddress('bc1qqqq'), /valid Zcash address/);
  assert.match(validateZcashAddress('u1'.padEnd(501, 'q')), /too long/);
});
