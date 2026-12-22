'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../server/shared/geo');

const city = (h) => geo.locateHostname(h)?.name ?? null;

test('router hostnames: carrier naming styles', () => {
  assert.equal(city('be3271.ccr41.lax04.atlas.cogentco.com'), 'Los Angeles');
  assert.equal(city('ae-2.r21.tokyjp05.jp.bb.gin.ntt.net'), 'Tokyo');
  assert.equal(city('ae1.3105.edge2.Sydney1.Level3.net'), 'Sydney');
  assert.equal(city('ffm-bb1-link.ip.twelve99.net'), 'Frankfurt');
  assert.equal(city('las-b24-link.ip.twelve99.net'), 'Los Angeles', "Arelion's las is Los Angeles");
  assert.equal(city('ae1.las2.example.net'), 'Las Vegas');
});

test('router hostnames: no city, or two different ones, is not a guess', () => {
  assert.equal(city(null), null);
  assert.equal(city('dns.google'), null);
  assert.equal(city('syd.example.net'), 'Sydney');
  assert.equal(city('xe-0.core1.example.sydney.com'), null, 'a company domain is not a location');
  assert.equal(city('syd-lax.link.example.net'), null, 'a link between two cities');
});

test('target names: tag, city and cloud region', () => {
  const at = (n) => { const r = geo.locateName(n); return r && [r.place.name, r.exact]; };
  assert.deepEqual(at('[IN] Vultr - Mumbai'), ['Mumbai', true]);
  assert.deepEqual(at('[BR] Vultr - São Paulo'), ['Sao Paulo', true]);
  assert.deepEqual(at('AWS - N. Virginia'), ['Ashburn', true]);
  assert.deepEqual(at('[UK] Mythic Beasts (LINX)'), ['London', false]);
  assert.deepEqual(at('[US/UT] University of Utah'), ['Salt Lake City', false]);
  assert.equal(at('Netflix'), null);
});

test('a place must be reachable in the time it answered', () => {
  const akl = geo.parseLocation('auckland'), lax = geo.parseLocation('Los Angeles'), syd = geo.parseLocation('Sydney');
  assert.equal(geo.reachable(akl, lax, 2), false, '10,000 km away in 2 ms');
  assert.equal(geo.reachable(akl, lax, 125), true);
  assert.equal(geo.reachable(akl, syd, 24), true);
});

test('typed locations', () => {
  assert.equal(geo.parseLocation('  Tauranga ').cc, 'NZ');
  assert.equal(geo.parseLocation('-37.7, 176.2').lat, -37.7);
  for (const bad of ['Atlantis', '', '99, 10', '10, 200']) assert.equal(geo.parseLocation(bad), null, bad);
});

test('the location setting refuses places it cannot put on the globe', () => {
  const { SettingsSchema } = require('../server/shared/schemas');
  assert.equal(SettingsSchema.safeParse({ own_location: 'Auckland' }).success, true);
  assert.equal(SettingsSchema.safeParse({ own_location: null }).success, true);
  assert.equal(SettingsSchema.safeParse({ own_location: 'Atlantis' }).success, false);
});
