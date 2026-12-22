'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('../server/shared/hosts');

test('isSafeHost rejects option-like and weird hosts', () => {
  for (const ok of ['example.com', '1.1.1.1', '2606:4700::1111', 'fe80::1%eth0', '::1', '::ffff:1.2.3.4', 'my_host-1.lan']) assert.ok(h.isSafeHost(ok), ok);
  for (const bad of ['-f', '--help', '', '.hidden', 'a b', 'a;b', '$(id)', 'x\n', 'a'.repeat(300)]) assert.ok(!h.isSafeHost(bad), JSON.stringify(bad));
});

test('internal addresses are recognised in every notation', () => {
  for (const ip of ['10.0.0.1', '172.31.0.1', '192.168.1.1', '127.0.0.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) assert.ok(h.isPrivate(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '2606:4700::1111', 'fd.example.com', null]) assert.ok(!h.isPrivate(ip), String(ip));
});

test('rate limits count an IPv6 /64 as one client', () => {
  const { clientKey } = require('../server/shared/proxy');
  assert.equal(clientKey('2001:db8:1:1::1'), clientKey('2001:db8:1:1:ffff:1:2:3'));
  assert.notEqual(clientKey('2001:db8:1:1::1'), clientKey('2001:db8:1:2::1'));
  assert.equal(clientKey('2001:db8::1'), '2001:db8:0:0::/64');
  assert.equal(clientKey('::1'), '0:0:0:0::/64');
  assert.equal(clientKey('::ffff:203.0.113.7'), '203.0.113.7');
  assert.equal(clientKey('203.0.113.7'), '203.0.113.7');
});

test('tcp and http targets', () => {
  assert.deepEqual(h.parseTcpTarget('example.com:443'), { host: 'example.com', port: 443 });
  assert.deepEqual(h.parseTcpTarget('[::1]:22'), { host: '::1', port: 22 });
  assert.equal(h.parseTcpTarget('example.com:99999'), null);
  assert.equal(h.parseTcpTarget('example.com'), null);
  assert.ok(h.parseHttpTarget('https://example.com/health'));
  assert.equal(h.parseHttpTarget('ftp://example.com'), null);
  assert.equal(h.validateHostFor('http', 'nope'), 'HTTP targets must be a full http:// or https:// URL');
  assert.equal(h.validateHostFor('icmp', '-f') !== null, true);
  assert.equal(h.probeHostname({ probe_type: 'http', host: 'https://[2001:db8::1]/x' }), '2001:db8::1');
});

test('notification URL validation', () => {
  assert.equal(h.validateChannelUrl('slack', 'https://hooks.slack.com/x'), null);
  assert.equal(h.validateChannelUrl('webhook', 'http://192.168.1.5:8123/api/webhook/x'), null);
  assert.ok(h.validateChannelUrl('webhook', 'http://169.254.169.254/latest'));
  assert.ok(h.validateChannelUrl('webhook', 'file:///etc/passwd'));
  assert.equal(h.validateChannelUrl('telegram', 'tgram://123:abc/456'), null);
  assert.ok(h.validateChannelUrl('telegram', 'https://x'));
});

test('link-local and metadata addresses are refused in every spelling', () => {
  for (const host of ['169.254.169.254', '[::ffff:169.254.169.254]', '2852039166', '[fe90::1]', '[fd00:ec2::254]', '0.0.0.0', '[::]', 'metadata.google.internal.']) {
    assert.ok(h.validateChannelUrl('webhook', `http://${host}/x`), host);
  }
  for (const host of ['10.0.0.5', '127.0.0.1', '[fd12::1]', 'example.com']) assert.equal(h.validateChannelUrl('webhook', `http://${host}/x`), null, host);
});

test('publicHost strips only the credentials of HTTP targets', () => {
  assert.equal(h.publicHost({ probe_type: 'http', host: 'https://u:p@example.com:8443/a?b=c' }), 'https://example.com:8443/a?b=c');
  assert.equal(h.publicHost({ probe_type: 'http', host: 'https://example.com' }), 'https://example.com');
  assert.equal(h.publicHost({ probe_type: 'tcp', host: 'example.com:22' }), 'example.com:22');
});
