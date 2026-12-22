// The Routing page's filters and totals, worked out from the list of paths so that everything on the
// page (globe, carriers, regions, list) always describes the same selection.

export const NO_FILTER = { q: '', carrier: '', region: '', type: '' };

export function filterPaths(paths, f, names = {}) {
  const words = (f.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return paths.filter((p) => {
    if (f.carrier && String(p.carrier) !== String(f.carrier)) return false;
    if (f.region && p.group !== f.region) return false;
    if (f.type && p.type !== f.type) return false;
    if (!words.length) return true;
    const text = `${p.name} ${p.group} ${p.as_path.map((a) => `as${a} ${names[a] || ''}`).join(' ')}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

const tally = (items) => {
  const m = new Map();
  for (const x of items) m.set(x, (m.get(x) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function summarise(paths) {
  const external = paths.filter((p) => p.carrier != null);
  const carriers = tally(external.map((p) => p.carrier)).map(([asn, targets]) => {
    const mine = external.filter((p) => p.carrier === asn);
    return {
      asn, targets, share: targets / external.length,
      direct: mine.filter((p) => p.type === 'direct').length,
      latency: mean(mine.map((p) => p.latency_ms).filter((v) => v != null)),
      groups: tally(mine.map((p) => p.group)),
    };
  });
  const regions = [...new Set(external.map((p) => p.group))].map((group) => {
    const mine = external.filter((p) => p.group === group);
    return { group, targets: mine.length, carriers: tally(mine.map((p) => p.carrier)) };
  });
  return {
    total: paths.length, external: external.length, carriers, regions,
    direct: external.filter((p) => p.type === 'direct').length,
    internal: paths.filter((p) => p.type === 'internal').length,
    unknown: paths.filter((p) => p.type === 'unknown').length,
  };
}

/** The stops of a path that can be drawn: the server, the cities found on the way, the target. */
export function stops(path, origin) {
  if (origin == null) return [];
  const s = [origin, ...path.via.map((v) => v.place)];
  if (path.place != null) s.push(path.place);
  return s.filter((p, i) => p !== s[i - 1]);
}

/** Lines for the globe: paths that share a leg and a carrier are one line, thicker the more there are. */
export function legsOf(paths, origin) {
  const legs = new Map();
  for (const p of paths) {
    const s = stops(p, origin);
    for (let i = 1; i < s.length; i++) {
      const last = i === s.length - 1 && p.place != null;
      // Dashed: nothing between the server and the target could be placed, or the target only roughly
      const rough = last && (!p.place_exact || p.via.length === 0);
      const key = `${s[i - 1]}-${s[i]}-${p.carrier}-${rough}`;
      const leg = legs.get(key) || { key, a: s[i - 1], b: s[i], carrier: p.carrier, rough, ids: [] };
      leg.ids.push(p.id);
      legs.set(key, leg);
    }
  }
  return [...legs.values()];
}
