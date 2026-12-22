'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { planStarts } = require('../server/probe/schedule');

test('after the first minute probes are spread over the whole interval, not bunched', () => {
  const plan = planStarts(Array.from({ length: 107 }, () => ({ interval_seconds: 300 })));
  assert.ok(plan.every((p) => p.first < 60_000), 'fresh results within a minute of a start');
  const perMinute = [0, 0, 0, 0, 0];
  for (const p of plan) perMinute[Math.floor((p.second % 300_000) / 60_000)]++;
  assert.ok(Math.max(...perMinute) <= 22 && Math.min(...perMinute) >= 21, `even load, got ${perMinute}`);
});

test('the second probe is neither rushed nor late', () => {
  for (const interval_seconds of [5, 60, 300, 3600]) {
    for (const n of [1, 2, 107]) {
      for (const p of planStarts(Array.from({ length: n }, () => ({ interval_seconds })))) {
        const gap = (p.second - p.first) / (interval_seconds * 1000);
        assert.ok(gap >= 0.5 && gap <= 1.5, `${interval_seconds}s, ${n} targets: ${gap}`);
      }
    }
  }
});
