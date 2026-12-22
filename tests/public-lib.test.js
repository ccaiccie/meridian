'use strict';
// Pure helpers of the public dashboard (ES modules, no browser needed)
const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../apps/public/src/lib.js');
const T = (status, in_maintenance = false) => ({ status, in_maintenance });

test('worstStatus does not depend on the order of the targets', async () => {
  const { worstStatus } = await load();
  assert.equal(worstStatus([T('UP'), T('DOWN', true)]), 'UP');
  assert.equal(worstStatus([T('DOWN', true), T('UP')]), 'UP');
  assert.equal(worstStatus([T('DOWN', true)]), 'MAINTENANCE');
  assert.equal(worstStatus([T('UP'), T('DEGRADED'), T('DOWN')]), 'DOWN');
  assert.equal(worstStatus([]), 'UNKNOWN');
});

test('latency is coloured against the target\'s own normal, not by distance', async () => {
  const { latencyColor } = await load();
  assert.equal(latencyColor(280, 278), 'var(--text)', 'far away is not a problem');
  assert.equal(latencyColor(280, null), 'var(--text)', 'no history, no verdict');
  assert.equal(latencyColor(3, 1), 'var(--text)', '2 ms more is noise');
  assert.equal(latencyColor(30, 20), 'var(--warning)');
  assert.equal(latencyColor(60, 20), 'var(--danger)');
});

test('staleSeconds allows for how often targets are actually probed', async () => {
  const { staleSeconds } = await load();
  const now = 1_700_000_000;
  const groups = (interval, age) => [{ targets: [{ interval_seconds: interval, last_checked: now - age }, { interval_seconds: 3600, last_checked: now - 3000 }] }];
  assert.equal(staleSeconds(groups(60, 120), now * 1000), null);
  assert.equal(staleSeconds(groups(60, 240), now * 1000), 240);
  assert.equal(staleSeconds(groups(300, 290), now * 1000), null, 'a 5-minute interval is not stale after 290 s');
  assert.equal(staleSeconds(groups(300, 600), now * 1000), 600);
  assert.equal(staleSeconds([{ targets: [{ interval_seconds: 60, last_checked: null }] }], now * 1000), null);
});

test('a card is not scaled to one delayed packet, but never cuts off the line', async () => {
  const { cardCeiling } = await load();
  const calm = Array.from({ length: 144 }, () => ({ mid: 12, max: 13 }));
  assert.equal(cardCeiling(calm), null, 'nothing sticks out');
  const top = cardCeiling([...calm, { mid: 12, max: 118 }]);
  assert.ok(top >= 13 && top <= 25, `got ${top}`);
  assert.ok(cardCeiling([...calm, { mid: 60, max: 118 }, { mid: 12, max: 400 }]) >= 60, 'a real rise stays in view');
  assert.equal(cardCeiling([]), null);
});
