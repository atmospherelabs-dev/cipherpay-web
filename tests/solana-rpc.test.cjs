const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Connection, PublicKey, SystemProgram, Transaction } = require('@solana/web3.js');

// Checkout asks the RPC route for a blockhash through web3.js, whose JSON-RPC
// client is the overridden `jayson` package. Exercise that call end to end.
const BLOCKHASH = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

async function withRpc(reply, run) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const request = JSON.parse(body);
      requests.push(request);
      res.setHeader('content-type', 'application/json');
      res.setHeader('connection', 'close');
      res.end(JSON.stringify({ jsonrpc: '2.0', id: request.id, ...reply }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(new Connection(`http://127.0.0.1:${server.address().port}`), requests);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

test('checkout reads a blockhash over JSON-RPC and builds an exact SOL transfer', async () => {
  await withRpc({ result: { context: { slot: 1 }, value: { blockhash: BLOCKHASH, lastValidBlockHeight: 100 } } }, async (connection, requests) => {
    const from = new PublicKey('Vote111111111111111111111111111111111111111');
    const to = new PublicKey('Stake11111111111111111111111111111111111111');
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports: 1234567890123n }));
    tx.feePayer = from;
    tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
    await connection.getLatestBlockhash();

    assert.equal(requests[0].jsonrpc, '2.0');
    assert.equal(requests[0].method, 'getLatestBlockhash');
    assert.match(requests[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notEqual(requests[0].id, requests[1].id);

    const message = tx.compileMessage();
    assert.equal(message.recentBlockhash, BLOCKHASH);
    assert.equal(Buffer.from(message.serialize()).includes(from.toBuffer()), true);
    assert.equal(tx.instructions[0].data.readBigUInt64LE(4), 1234567890123n);
  });
});

test('an RPC error reaches checkout instead of a usable blockhash', async () => {
  await withRpc({ error: { code: -32005, message: 'Node is behind' } }, async connection => {
    await assert.rejects(connection.getLatestBlockhash(), /Node is behind/);
  });
});
