'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../apps/public/src/routing.js');

const P = [
  { id: 1, name: 'Tokyo mirror', group: 'Asia', as_path: [1, 10, 20], carrier: 10, type: 'transit', latency_ms: 100, via: [{ place: 1 }], place: 2, place_exact: true },
  { id: 2, name: 'Osaka mirror', group: 'Asia', as_path: [1, 10], carrier: 10, type: 'direct', latency_ms: 200, via: [{ place: 1 }], place: 3, place_exact: false },
  { id: 3, name: 'Local', group: 'Home', as_path: [1], carrier: null, type: 'internal', latency_ms: 1, via: [], place: null, place_exact: false },
];

test('filters combine, and search covers names and networks', async () => {
  const { filterPaths, NO_FILTER } = await load();
  const got = (f) => filterPaths(P, { ...NO_FILTER, ...f }, { 20: 'Example Net' }).map((p) => p.id);
  assert.deepEqual(got({}), [1, 2, 3]);
  assert.deepEqual(got({ carrier: '10', type: 'direct' }), [2]);
  assert.deepEqual(got({ q: 'example mirror' }), [1]);
  assert.deepEqual(got({ region: 'Home' }), [3]);
});

test('totals describe the selection', async () => {
  const { summarise } = await load();
  const s = summarise(P);
  assert.deepEqual([s.total, s.external, s.direct, s.internal], [3, 2, 1, 1]);
  assert.deepEqual([s.carriers[0].asn, s.carriers[0].share, s.carriers[0].latency], [10, 1, 150]);
  assert.deepEqual(summarise([]).carriers, []);
});

test('shared legs become one line; an uncertain last leg is marked', async () => {
  const { legsOf } = await load();
  const legs = legsOf(P, 0);
  assert.deepEqual(legs.map((l) => [l.a, l.b, l.ids.length, l.rough]), [[0, 1, 2, false], [1, 2, 1, false], [1, 3, 1, true]]);
});
