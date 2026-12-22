'use strict';

const WARMUP_MS = 60_000;

/**
 * When to probe each target that is being (re)started, in ms from now: `first`, then `second`, then
 * every interval after that.
 *
 * The first probes are squeezed into a minute so a restart has fresh results quickly. From the second on,
 * each target has its own evenly spaced place in its interval. Without that the whole fleet kept probing
 * in the same minute forever: as many pings at once as allowed, then nothing for the rest of the
 * interval, so one busy moment on the server or its uplink showed up on every target.
 */
function planStarts(targets) {
  return targets.map((t, i) => {
    const interval = t.interval_seconds * 1000;
    const share = i / targets.length;
    const first = Math.floor(Math.min(WARMUP_MS, interval) * share);
    const slot = Math.floor(interval * share);
    // Never two probes in quick succession, and never a gap of more than one and a half intervals
    const second = slot - first >= interval / 2 ? slot : slot + interval;
    return { first, second };
  });
}

module.exports = { planStarts };
