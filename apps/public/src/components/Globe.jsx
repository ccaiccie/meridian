import { useEffect, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoInterpolate, geoOrthographic, geoPath, geoRotation, geoDistance } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { legsOf, stops } from '../routing';

const LAND = feature(world, world.objects.land);
const BORDERS = mesh(world, world.objects.countries, (a, b) => a !== b);
const GRID = geoGraticule10();
const STEPS = 48;
const RAD = Math.PI / 180;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// A leg as points above the surface: [lon, lat, height], higher the further it goes
// `lane` lifts carriers that share a route apart, so each keeps its own line and colour
function arc(a, b, lane = 0) {
  const at = geoInterpolate([a.lon, a.lat], [b.lon, b.lat]);
  const far = geoDistance([a.lon, a.lat], [b.lon, b.lat]) / Math.PI;
  const peak = 0.02 + 0.16 * far + lane * (0.012 + 0.04 * far);
  return Array.from({ length: STEPS + 1 }, (_, i) => [...at(i / STEPS), peak * Math.sin((Math.PI * i) / STEPS)]);
}

/**
 * The routing globe, drawn on two canvases: the Earth (redrawn only when the view moves) and, above it,
 * the paths with traffic running along them.
 */
export default function Globe({ paths, places, origin, slot, label, selected, onPick, onFocus }) {
  const box = useRef(null), earth = useRef(null), net = useRef(null);
  const [tip, setTip] = useState(null);
  const view = useRef(null);

  const scene = useMemo(() => {
    const lanes = new Map();
    const legs = legsOf(paths, origin).sort((x, y) => y.ids.length - x.ids.length).map((l) => {
      const route = [l.a, l.b].sort((x, y) => x - y).join('-');
      const lane = lanes.get(route) || 0;
      lanes.set(route, lane + 1);
      return { ...l, points: arc(places[l.a], places[l.b], lane) };
    });
    const ends = new Map();
    for (const p of paths) if (p.place != null) ends.set(p.place, [...(ends.get(p.place) || []), p]);
    const between = new Set(paths.flatMap((p) => p.via.map((v) => v.place)));
    const legOf = (p, a, b) => legs.find((l) => l.a === a && l.b === b && l.ids.includes(p.id));
    const runs = paths.map((p) => {
      const s = stops(p, origin);
      return { p, legs: s.slice(1).map((b, i) => legOf(p, s[i], b)).filter(Boolean) };
    }).filter((r) => r.legs.length);
    return { legs, ends, between, runs };
  }, [paths, places, origin]);

  // The drawing loop reads the latest props from here instead of being rebuilt by them
  const live = useRef({});
  useEffect(() => { live.current = { scene, selected, slot, places, origin }; view.current?.refresh(); }, [scene, selected, slot, places, origin]);

  useEffect(() => {
    const E = earth.current.getContext('2d'), N = net.current.getContext('2d');
    const home = live.current.places[live.current.origin];
    const v = { lon: home.lon + 25, lat: clamp(home.lat * 0.5, -35, 35), zoom: 1, w: 0, h: 0, moved: true, spin: !calm(), hover: null, to: null };
    let frame = 0, onScreen = true, css = {}, pointer = null;
    const pointers = new Map();
    let last = performance.now(), pulseAt = 0;

    const readCss = () => {
      const c = getComputedStyle(box.current);
      css = Object.fromEntries(['sea', 'sea-edge', 'land', 'border', 'grid', 'halo', 'halo-end', 'ink', 'ring'].map((k) => [k, c.getPropertyValue(`--globe-${k}`).trim()]));
      css.series = Array.from({ length: 7 }, (_, i) => c.getPropertyValue(`--c${i}`).trim());
      v.moved = true; wake();
    };
    const radius = () => Math.min(v.w, v.h) * 0.42 * v.zoom;
    const spot = (rot, [lon, lat, up = 0]) => {
      const [l, p] = rot([lon, lat]);
      const x = Math.cos(p * RAD) * Math.sin(l * RAD), y = -Math.sin(p * RAD), z = Math.cos(p * RAD) * Math.cos(l * RAD);
      const k = radius() * (1 + up);
      return { x: v.w / 2 + x * k, y: v.h / 2 + y * k, seen: z > 0 || Math.hypot(x, y) * (1 + up) > 1 };
    };
    const rotation = () => geoRotation([-v.lon, -v.lat]);

    function drawEarth() {
      const r = radius(), cx = v.w / 2, cy = v.h / 2;
      E.clearRect(0, 0, v.w, v.h);
      const glow = E.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.14);
      glow.addColorStop(0, css.halo); glow.addColorStop(1, css['halo-end']);
      E.fillStyle = glow; E.beginPath(); E.arc(cx, cy, r * 1.14, 0, 7); E.fill();
      const sea = E.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      sea.addColorStop(0, css.sea); sea.addColorStop(1, css['sea-edge']);
      E.fillStyle = sea; E.beginPath(); E.arc(cx, cy, r, 0, 7); E.fill();
      const path = geoPath(geoOrthographic().rotate([-v.lon, -v.lat]).translate([cx, cy]).scale(r).precision(0.6), E);
      E.lineWidth = 0.5; E.strokeStyle = css.grid; E.beginPath(); path(GRID); E.stroke();
      E.fillStyle = css.land; E.beginPath(); path(LAND); E.fill();
      E.lineWidth = 0.6; E.strokeStyle = css.border; E.beginPath(); path(BORDERS); E.stroke();
    }

    function drawNet(now) {
      const { scene: s, selected: sel, slot: slotOf, places: pl, origin: o } = live.current;
      const col = (asn) => css.series[slotOf(asn)];
      const rot = rotation();
      N.clearRect(0, 0, v.w, v.h);
      N.lineCap = 'round';
      const hot = (l) => (sel ? l.ids.includes(sel) : v.hover?.leg ? v.hover.leg === l : v.hover?.place != null ? l.b === v.hover.place || l.a === v.hover.place : null);
      const lines = s.legs.map((l) => {
        l.screen = l.points.map((p) => spot(rot, p));
        return { l, on: hot(l) };
      }).sort((a, b) => Number(!!a.on) - Number(!!b.on));
      for (const { l, on } of lines) {
        N.strokeStyle = col(l.carrier);
        N.globalAlpha = on === null ? 0.62 : on ? 1 : 0.1;
        N.lineWidth = Math.min(4, 1 + Math.log2(l.ids.length) * 0.6) + (on ? 1 : 0);
        N.setLineDash(l.rough ? [4, 5] : []);
        N.beginPath();
        let pen = false;
        for (const p of l.screen) { if (!p.seen) pen = false; else if (pen) N.lineTo(p.x, p.y); else { N.moveTo(p.x, p.y); pen = true; } }
        N.stroke();
      }
      N.setLineDash([]);

      if (!calm()) {
        const runs = sel ? s.runs.filter((r) => r.p.id === sel) : s.runs;
        runs.forEach((r, i) => {
          const t = ((now / (sel ? 2600 : 5200) + i * 0.618) % 1) * r.legs.length;
          const l = r.legs[Math.floor(t)];
          const p = l.screen[Math.round((t % 1) * STEPS)];
          if (!p.seen || (!sel && hot(l) === false)) return;
          N.globalAlpha = 0.95; N.fillStyle = css.ink;
          N.beginPath(); N.arc(p.x, p.y, sel ? 3 : 1.7, 0, 7); N.fill();
        });
      }

      v.dots = [];
      const chosen = sel && s.runs.find((r) => r.p.id === sel)?.p;
      const route = chosen ? stops(chosen, o) : null;
      const dot = (id, size, fill, alpha) => {
        const p = spot(rot, [pl[id].lon, pl[id].lat]);
        if (!p.seen) return null;
        N.globalAlpha = alpha; N.fillStyle = css.ring; N.beginPath(); N.arc(p.x, p.y, size + 2, 0, 7); N.fill();
        N.fillStyle = fill; N.beginPath(); N.arc(p.x, p.y, size, 0, 7); N.fill();
        return p;
      };
      for (const id of s.between) if (!s.ends.has(id) && id !== o) { const p = dot(id, 2.5, css.ink, route && !route.includes(id) ? 0.15 : 0.7); if (p) v.dots.push({ id, ...p }); }
      for (const [id, list] of s.ends) {
        if (id === o) continue;
        const p = dot(id, Math.min(8, 3.2 + Math.sqrt(list.length)), col(list[0].carrier), route && !route.includes(id) ? 0.18 : 1);
        if (p) v.dots.push({ id, ...p });
      }
      const h = dot(o, 6, css.ink, 1);
      if (h) v.dots.push({ id: o, ...h });

      // Names: the stops of the chosen path, otherwise only the start
      N.globalAlpha = 1; N.font = '600 11px Inter, system-ui, sans-serif'; N.lineWidth = 3; N.strokeStyle = css.ring; N.fillStyle = css.ink; N.lineJoin = 'round';
      const taken = [];
      for (const id of route || [o]) {
        const p = v.dots.find((d) => d.id === id);
        if (!p) continue;
        const w = N.measureText(pl[id].name).width;
        const at = [[p.x + 10, p.y + 4], [p.x - w - 10, p.y + 4], [p.x - w / 2, p.y - 13], [p.x - w / 2, p.y + 21]]
          .find(([x, y]) => x > 2 && x + w < v.w - 2 && !taken.some((b) => x < b[0] + b[2] && x + w > b[0] && Math.abs(y - b[1]) < 14));
        if (!at) continue;
        taken.push([at[0], at[1], w]);
        N.strokeText(pl[id].name, ...at); N.fillText(pl[id].name, ...at);
      }
    }

    function tick(now) {
      frame = 0;
      const dt = Math.min(60, now - last); last = now;
      if (v.to) {
        const t = clamp((now - v.to.start) / v.to.ms, 0, 1), e = t * t * (3 - 2 * t);
        const [lon, lat] = v.to.path(e);
        v.lon = lon; v.lat = lat; v.zoom = v.to.z0 + (v.to.z1 - v.to.z0) * e; v.moved = true;
        if (t === 1) v.to = null;
      } else if (v.spin && !v.hover && !live.current.selected) { v.lon += dt * 0.0035; v.moved = true; }
      const moving = !!v.to || !calm();
      // The dots on the lines don't need 60 frames a second
      if (v.moved || now - pulseAt > 32) { if (v.moved) drawEarth(); drawNet(now); pulseAt = now; v.moved = false; }
      if (moving) wake();
    }
    function wake() { if (!frame && onScreen && v.w) frame = requestAnimationFrame(tick); }
    const redraw = () => { v.moved = true; wake(); };

    view.current = {
      refresh() { v.hover = null; setTip(null); redraw(); },
      travel(route) {
        const total = route.slice(1).reduce((n, b, i) => n + geoDistance(route[i], b), 0);
        // Short enough to see whole: centre on it. Longer: follow it round the globe
        if (total < 1.3) { this.fly(...geoInterpolate(route[0], route[route.length - 1])(0.5), total < 0.4 ? 3 : total < 0.9 ? 1.6 : 1.1); return; }
        const legs = [[v.lon, v.lat], ...route].slice(1).map((b, i) => geoInterpolate(i ? route[i - 1] : [v.lon, v.lat], b));
        v.spin = false;
        v.to = {
          path: (e) => { const t = Math.min(e * legs.length, legs.length - 1e-6); const [lon, lat] = legs[Math.floor(t)](t % 1); return [lon, clamp(lat, -75, 75)]; },
          z0: v.zoom, z1: 1.15, start: performance.now(), ms: calm() ? 1 : 700 * legs.length,
        };
        wake();
      },
      fly(lon, lat, zoom) {
        v.spin = false;
        v.to = { path: geoInterpolate([v.lon, v.lat], [lon, clamp(lat, -75, 75)]), z0: v.zoom, z1: zoom, start: performance.now(), ms: calm() ? 1 : 900 };
        wake();
      },
      zoom(by) { v.to = null; v.zoom = clamp(v.zoom * by, 0.8, 8); redraw(); },
      home() { const h = live.current.places[live.current.origin]; this.fly(h.lon + 25, clamp(h.lat * 0.5, -35, 35), 1); v.spin = !calm(); },
    };

    function hit(x, y) {
      let best = null, d = 13;
      for (const p of v.dots || []) { const k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; best = { place: p.id }; } }
      if (best) return best;
      d = 7;
      const sel = live.current.selected;
      for (const l of live.current.scene.legs) {
        if (sel && !l.ids.includes(sel)) continue;
        for (let i = 1; i < l.screen?.length; i++) {
          const a = l.screen[i - 1], b = l.screen[i];
          if (!a.seen || !b.seen) continue;
          const t = clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1), 0, 1);
          const k = Math.hypot(a.x + t * (b.x - a.x) - x, a.y + t * (b.y - a.y) - y);
          if (k < d) { d = k; best = { leg: l }; }
        }
      }
      return best;
    }
    const where = (e) => { const b = net.current.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const hover = (h, x, y) => {
      v.hover = h; net.current.style.cursor = h ? 'pointer' : 'grab';
      setTip(h ? { ...h, x, y, left: x > v.w / 2, up: y > v.h / 2 } : null);
      redraw();
    };

    const down = (e) => {
      net.current.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, where(e));
      pointer = { from: where(e), last: where(e), dragged: false };
      v.to = null;
    };
    const move = (e) => {
      const [x, y] = where(e);
      if (!pointers.has(e.pointerId)) { hover(hit(x, y), x, y); return; }
      if (pointers.size === 2) {
        const gap = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
        const before = gap(); pointers.set(e.pointerId, [x, y]);
        v.spin = false; pointer.dragged = true; view.current.zoom(gap() / before);
        return;
      }
      pointers.set(e.pointerId, [x, y]);
      if (!pointer.dragged && Math.hypot(x - pointer.from[0], y - pointer.from[1]) < 5) return;
      pointer.dragged = true; v.spin = false; v.hover = null; setTip(null);
      net.current.style.cursor = 'grabbing';
      const k = 60 / radius();
      v.lon -= (x - pointer.last[0]) * k; v.lat = clamp(v.lat + (y - pointer.last[1]) * k, -85, 85);
      pointer.last = [x, y];
      redraw();
    };
    const up = (e) => {
      if (!pointers.delete(e.pointerId)) return;
      net.current.style.cursor = 'grab';
      if (e.type !== 'pointerup' || !pointer || pointer.dragged) return;
      const [x, y] = where(e), h = hit(x, y);
      v.spin = false;
      if (e.pointerType !== 'mouse') hover(h, x, y);
      live.current.pick?.(h);
    };
    const leave = () => { if (!pointers.size) hover(null); };
    const wheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); v.spin = false; view.current.zoom(Math.exp(-e.deltaY * 0.01)); };

    const c = net.current;
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', leave);
    c.addEventListener('wheel', wheel, { passive: false });

    const size = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect, px = Math.min(2, window.devicePixelRatio || 1);
      if (!width || !height) return;
      v.w = width; v.h = height;
      for (const el of [earth.current, net.current]) { el.width = width * px; el.height = height * px; el.getContext('2d').setTransform(px, 0, 0, px, 0, 0); }
      redraw();
    });
    size.observe(box.current);
    const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) redraw(); });
    seen.observe(box.current);
    const theme = new MutationObserver(readCss);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    readCss();

    return () => {
      cancelAnimationFrame(frame); onScreen = false; size.disconnect(); seen.disconnect(); theme.disconnect();
      c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('pointerleave', leave);
      c.removeEventListener('wheel', wheel);
    };
  }, []);

  // Travel along the chosen path to its target
  const flown = useRef(null);
  useEffect(() => {
    if (flown.current === selected) return;
    flown.current = selected;
    const p = selected && paths.find((x) => x.id === selected);
    const s = p ? stops(p, origin).map((id) => [places[id].lon, places[id].lat]) : [];
    if (s.length > 1) view.current.travel(s);
  }, [selected, paths, places, origin]);

  useEffect(() => {
    live.current.pick = (h) => {
      if (!h) { onPick(null); return; }
      const mine = h.leg ? paths.filter((p) => h.leg.ids.includes(p.id))
        : h.place === origin ? [] : paths.filter((p) => stops(p, origin).includes(h.place));
      if (mine.length === 1) onPick(mine[0].id);
      else if (mine.length) onFocus({ label: h.leg ? `${places[h.leg.a].name} → ${places[h.leg.b].name}` : `Through or to ${places[h.place].name}`, ids: mine.map((p) => p.id) });
    };
  });

  const about = () => {
    if (tip.leg) return { title: `${places[tip.leg.a].name} → ${places[tip.leg.b].name}`, sub: label(tip.leg.carrier), ids: tip.leg.ids };
    return { title: places[tip.place].name, sub: tip.place === origin ? 'Where Meridian measures from' : null, ids: tip.place === origin ? [] : paths.filter((p) => stops(p, origin).includes(tip.place)).map((p) => p.id) };
  };
  const known = tip && (tip.leg ? places[tip.leg.a] && places[tip.leg.b] : places[tip.place]);
  const t = known ? about() : null;
  const list = t ? paths.filter((p) => t.ids.includes(p.id)) : [];

  return (
    <div className="globe" ref={box}>
      <canvas ref={earth} aria-hidden="true" />
      <canvas ref={net} role="img" aria-label={`Globe showing ${paths.length} network paths. The same paths are in the list next to it.`} />
      <div className="globe-tools">
        <button type="button" aria-label="Zoom in" onClick={() => view.current.zoom(1.4)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => view.current.zoom(1 / 1.4)}>−</button>
        <button type="button" aria-label="Reset the view" onClick={() => view.current.home()}>⟲</button>
      </div>
      {t && (
        <div className="globe-tip" style={{ [tip.left ? 'right' : 'left']: tip.left ? `calc(100% - ${tip.x - 14}px)` : tip.x + 14, [tip.up ? 'bottom' : 'top']: tip.up ? `calc(100% - ${tip.y - 10}px)` : tip.y + 10 }}>
          <b>{t.title}</b>
          {t.sub && <div className="muted">{t.sub}</div>}
          {list.slice(0, 5).map((p) => <div key={p.id} className="globe-tip-row"><i style={{ background: `var(--c${slot(p.carrier)})` }} />{p.name}<span>{p.latency_ms != null ? `${p.latency_ms} ms` : ''}</span></div>)}
          {list.length > 5 && <div className="muted">and {list.length - 5} more. Click to list them</div>}
        </div>
      )}
    </div>
  );
}
