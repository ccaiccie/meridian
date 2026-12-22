'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { httpProbe } = require('../server/probe/http');

const serve = (t, onSocket) => new Promise((resolve) => {
  const s = net.createServer((c) => { c.on('error', () => {}); onSocket(c); }).listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${s.address().port}/`));
  t.after(() => s.close());
});

test('up, HTTP error and refused connection', async (t) => {
  const ok = await httpProbe(await serve(t, (c) => c.end('HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n')));
  assert.equal(ok.error, null);
  assert.equal(ok.packet_loss, 0);
  const bad = await httpProbe(await serve(t, (c) => c.end('HTTP/1.1 503 No\r\nContent-Length: 0\r\n\r\n')));
  assert.equal(bad.error, 'HTTP 503');
  assert.equal((await httpProbe('http://127.0.0.1:1/')).error, 'ECONNREFUSED');
});

test('a server that trickles headers cannot hold a probe slot past the deadline', async (t) => {
  const url = await serve(t, (c) => {
    c.write('HTTP/1.1 200 OK\r\n');
    const i = setInterval(() => c.write('X-Slow: 1\r\n'), 500);
    c.on('close', () => clearInterval(i));
  });
  const started = Date.now();
  const r = await httpProbe(url);
  assert.equal(r.error, 'Request timed out');
  assert.ok(Date.now() - started < 12_000);
});
