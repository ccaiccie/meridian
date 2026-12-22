import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRouting } from '../hooks/useApi';
import { AsPath } from '../components/Traceroute';
import { NO_FILTER, filterPaths, stops, summarise } from '../routing';

const Globe = lazy(() => import('../components/Globe'));

const TYPES = [['', 'All'], ['direct', 'Direct'], ['transit', 'Transit'], ['internal', 'In-network']];
const COLOURS = 6; // the biggest carriers have a colour of their own, the rest share grey (slot 0)

function kind(c) {
  if (c.direct === c.targets) return { label: 'Direct peer', cls: 'direct' };
  if (c.direct === 0) return { label: 'Transit', cls: 'transit' };
  return { label: 'Mixed', cls: 'mixed' };
}

const short = (n) => (n || '').split(/,| - /)[0].replace(/\s+(Inc|LLC|AB|SAS|B\.V\.|Limited|Ltd|Corporation|Parent)\.?$/i, '').trim().slice(0, 22);
const ms = (v) => (v == null ? '—' : `${v < 10 ? v.toFixed(1) : Math.round(v)} ms`);

function PathDetail({ path, r, slot, names, onClose }) {
  const s = stops(path, r.origin);
  const drawn = path.place != null || path.via.length > 0;
  return (
    <div className="path-detail">
      <button type="button" className="chip-btn" onClick={onClose}>← All paths</button>
      <h3>{path.name}</h3>
      <div className="muted">{path.group} · {path.type === 'internal' ? 'stays in-network' : path.type === 'unknown' ? 'carrier unknown' : <><i className="key" style={{ background: `var(--c${slot(path.carrier)})` }} />{path.type === 'direct' ? 'direct to' : 'via'} {short(r.names[path.carrier]) || `AS${path.carrier}`}</>}</div>
      <div className="path-ms">{ms(path.latency_ms)}<small>average, last 24 hours</small></div>
      {drawn && (
        <ol className="stops">
          {s.map((id, i) => {
            const here = path.via.find((v) => v.place === id);
            const last = i === s.length - 1 && path.place != null;
            return (
              <li key={`${id}-${i}`} className={last ? 'end' : ''}>
                <b>{r.places[id].name}</b>
                <span className="muted">{i === 0 ? 'this server' : last ? (path.place_exact ? 'target' : 'target, roughly') : here?.asn ? short(r.names[here.asn]) || `AS${here.asn}` : ''}</span>
              </li>
            );
          })}
        </ol>
      )}
      {drawn && path.via.length === 0 && <p className="muted note">No router on the way has a city in its name, so the line goes straight to the target.</p>}
      {!drawn && <p className="muted note">Not on the globe: nothing on this path gives a location, or it answers too quickly to be where it is registered (usually a nearby copy of a global service).</p>}
      <div className="path-label">Networks crossed</div>
      <AsPath path={path.as_path} names={names} />
      <Link className="path-link" to={`/target/${path.id}`}>Full traceroute and latency →</Link>
    </div>
  );
}

export default function Routing() {
  const q = useRouting();
  const [params, setParams] = useSearchParams();
  const [focus, setFocus] = useState(null); // { label, ids }: paths picked on the globe
  const filter = { q: params.get('q') || '', carrier: params.get('carrier') || '', region: params.get('region') || '', type: params.get('type') || '' };
  const picked = Number(params.get('path')) || null;

  const patch = useCallback((change) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(change)) if (v) next.set(k, v); else next.delete(k);
    return next;
  }, { replace: true }), [setParams]);
  const set = (change) => { setFocus(null); patch({ path: null, ...change }); };
  const pick = useCallback((id) => patch({ path: id }), [patch]);

  const r = q.data;
  const all = useMemo(() => (r ? summarise(r.paths) : null), [r]);
  // A carrier keeps its colour whatever is filtered
  const slot = useCallback((asn) => { const i = all ? all.carriers.findIndex((c) => c.asn === asn) : -1; return i >= 0 && i < COLOURS ? i + 1 : 0; }, [all]);
  const { q: words, carrier, region, type } = filter;
  const shown = useMemo(() => {
    if (!r) return [];
    const list = filterPaths(r.paths, { q: words, carrier, region, type }, r.names);
    return focus ? list.filter((p) => focus.ids.includes(p.id)) : list;
  }, [r, words, carrier, region, type, focus]);
  const names = useMemo(() => new Map(Object.entries(r?.names || {}).map(([a, n]) => [Number(a), short(n)])), [r]);
  const focusOn = useCallback((f) => { setFocus(f); patch({ path: null }); }, [patch]);

  if (q.isLoading) return <div className="spinner" />;
  if (!r) return <div className="error-state">Failed to load routing data.</div>;
  if (!r.paths.length) return <div className="empty-note">No traceroutes have been recorded yet — routing data appears once the probe worker has traced your targets.</div>;

  const sum = summarise(shown);
  const label = (asn) => (asn == null ? 'In-network' : short(r.names[asn]) || `AS${asn}`);
  const top = all.carriers[0];
  const topShare = top ? Math.round(top.share * 100) : 0;
  const depending = top ? all.regions.filter((g) => g.carriers[0][0] === top.asn && g.carriers[0][1] / g.targets >= 0.8).length : 0;
  const filtered = Object.keys(NO_FILTER).some((k) => filter[k]) || !!focus;
  const path = shown.find((p) => p.id === picked) || null;
  const lat = shown.map((p) => p.latency_ms).filter((v) => v != null);
  const undrawn = shown.filter((p) => stops(p, r.origin).length < 2 && p.place !== r.origin).length;
  const sorted = [...shown].sort((a, b) => (a.latency_ms ?? 1e9) - (b.latency_ms ?? 1e9));
  const slowest = Math.max(1, ...lat);

  return (
    <div>
      <div className="group-toolbar">
        <div className="group-header">
          <div className="group-title">Routing</div>
          <div className="group-sub">
            How traffic leaves {r.own_name || 'your network'}{r.own_asn ? ` (AS${r.own_asn})` : ''} — from the latest traceroute to {r.traced} public targets. The first network after yours is the carrier, or peer, the traffic is handed to.
          </div>
        </div>
      </div>

      <div className="route-filters">
        <input className="toolbar-search" type="search" aria-label="Search paths" placeholder="Search a target, network or AS…" value={filter.q} onChange={(e) => set({ q: e.target.value })} />
        <select className="toolbar-select" aria-label="Carrier" value={filter.carrier} onChange={(e) => set({ carrier: e.target.value })}>
          <option value="">Every carrier</option>
          {all.carriers.map((c) => <option key={c.asn} value={c.asn}>{label(c.asn)} ({c.targets})</option>)}
        </select>
        <select className="toolbar-select" aria-label="Region" value={filter.region} onChange={(e) => set({ region: e.target.value })}>
          <option value="">Every region</option>
          {[...new Set(r.paths.map((p) => p.group))].map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <div className="seg">
          {TYPES.map(([v, text]) => <button key={v} type="button" className={filter.type === v ? 'on' : ''} aria-pressed={filter.type === v} onClick={() => set({ type: v })}>{text}</button>)}
        </div>
        {focus && <button type="button" className="chip-btn on" onClick={() => setFocus(null)}>{focus.label} ✕</button>}
        {filtered && <button type="button" className="chip-btn" onClick={() => set(NO_FILTER)}>Clear filters</button>}
      </div>

      <div className="overview-stats">
        <div className="stat-pill"><span className="stat-pill-label">Traced</span><span className="stat-pill-value">{sum.total}{filtered && <small className="muted"> of {r.traced}</small>}</span></div>
        <div className="stat-pill"><span className="stat-pill-label">Next-hop networks</span><span className="stat-pill-value">{sum.carriers.length}</span></div>
        <div className="stat-pill"><span className="stat-pill-label">Direct peering</span><span className="stat-pill-value online">{sum.external ? Math.round((sum.direct / sum.external) * 100) : 0}%</span></div>
        <div className="stat-pill"><span className="stat-pill-label">Stay in-network</span><span className="stat-pill-value">{sum.internal}</span></div>
        <div className="stat-pill"><span className="stat-pill-label">Average latency</span><span className="stat-pill-value">{ms(lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length : null)}</span></div>
      </div>

      {topShare >= 35 && !filtered && (
        <div className="banner" style={{ border: '1px solid rgba(245,158,11,0.35)', background: 'rgba(245,158,11,0.08)', color: 'var(--warning)' }}>
          <strong>{topShare}% of paths leave via {r.names[top.asn] || `AS${top.asn}`}.</strong> {depending > 0 && `${depending} region${depending > 1 ? 's' : ''} depend on it almost entirely. `}
          An outage or congestion there would affect that share of destinations at once.
        </div>
      )}

      <section className="panel route-map">
        <div className="route-stage">
          {r.origin == null
            ? <div className="empty-note">The globe needs to know where this server is. Set it in the admin (Settings → Data).</div>
            : (
              <Suspense fallback={<div className="spinner" />}>
                <Globe paths={shown} places={r.places} origin={r.origin} slot={slot} label={label} selected={path?.id ?? null} onPick={pick} onFocus={focusOn} />
              </Suspense>
            )}
          <div className="route-legend">
            {all.carriers.slice(0, COLOURS).map((c) => (
              <button key={c.asn} type="button" className={filter.carrier === String(c.asn) ? 'on' : ''} aria-pressed={filter.carrier === String(c.asn)} onClick={() => set({ carrier: filter.carrier === String(c.asn) ? '' : String(c.asn) })}>
                <i className="key" style={{ background: `var(--c${slot(c.asn)})` }} />{label(c.asn)}
              </button>
            ))}
            {all.carriers.length > COLOURS && <span><i className="key" style={{ background: 'var(--c0)' }} />Other</span>}
          </div>
          <div className="muted note">
            Drag to turn it, click a line or a city to explore. Cities come from router names, so they are a best guess; dashed means the way there, or the exact place, isn't known.
            {undrawn > 0 && ` ${undrawn} path${undrawn > 1 ? 's have' : ' has'} no known location and ${undrawn > 1 ? 'are' : 'is'} only in the list.`}
          </div>
        </div>

        <div className="route-side">
          {path ? <PathDetail path={path} r={r} slot={slot} names={names} onClose={() => pick(null)} /> : (
            <>
              <h2 className="panel-title">{shown.length} path{shown.length !== 1 ? 's' : ''}, nearest first</h2>
              <div className="path-list">
                {sorted.map((p) => (
                  <button key={p.id} type="button" className="path-item" onClick={() => pick(p.id)}>
                    <i className="key" style={{ background: `var(--c${slot(p.carrier)})` }} />
                    <span className="path-name">{p.name}<small>{p.type === 'unknown' ? 'carrier unknown' : label(p.carrier)}</small></span>
                    <span className="path-lat">{ms(p.latency_ms)}<em><u style={{ width: `${((p.latency_ms || 0) / slowest) * 100}%` }} /></em></span>
                  </button>
                ))}
                {!shown.length && <div className="empty-note">No paths match these filters.</div>}
              </div>
            </>
          )}
        </div>
      </section>

      {sum.carriers.length > 0 && (
        <section className="panel">
          <h2 className="panel-title">Carriers and peers</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="list-table route-table">
              <thead><tr><th>Network</th><th>Type</th><th style={{ minWidth: 180 }}>Share of paths</th><th>Targets</th><th>Avg latency</th><th>Used for</th></tr></thead>
              <tbody>
                {sum.carriers.map((c) => {
                  const k = kind(c);
                  const uses = c.groups.map(([name, n]) => `${name} (${n})`);
                  return (
                    <tr key={c.asn}>
                      <td className="r-name"><button type="button" className="aschip" title="Show only this carrier" onClick={() => set({ carrier: String(c.asn) })}><i className="key" style={{ background: `var(--c${slot(c.asn)})` }} />AS{c.asn}</button> {r.names[c.asn] || ''}</td>
                      <td className="r-kind"><span className={`route-kind ${k.cls}`}>{k.label}</span></td>
                      <td className="r-share">
                        <div className="share-bar"><i style={{ width: `${Math.max(2, c.share * 100)}%`, background: `var(--c${slot(c.asn)})` }} /><span>{(c.share * 100).toFixed(0)}%</span></div>
                      </td>
                      <td className="r-count">{c.targets}</td>
                      <td className="muted r-ms">{c.latency != null ? `${c.latency.toFixed(0)} ms` : '—'}</td>
                      <td className="used-for muted" title={uses.join(', ')}>{uses.slice(0, 3).join(', ')}{uses.length > 3 ? ` +${uses.length - 3}` : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {sum.regions.length > 0 && (
        <section className="panel">
          <h2 className="panel-title">By region</h2>
          {sum.unknown > 0 && <div className="muted" style={{ fontSize: 11, marginBottom: 8 }}>{sum.unknown} path{sum.unknown > 1 ? 's' : ''} didn't pass through {r.own_name || `AS${r.own_asn}`} and {sum.unknown > 1 ? 'are' : 'is'} left out. If your own routers don't answer traceroute, set your AS number in the admin (Settings → Data).</div>}
          {sum.regions.map((g) => (
            <button key={g.group} type="button" className="region-row" title="Show only this region" onClick={() => set({ region: g.group })}>
              <span className="region-name">{g.group}<small>{g.targets} target{g.targets !== 1 ? 's' : ''}</small></span>
              <span className="region-bar">
                {g.carriers.map(([asn, n]) => <i key={asn} title={`${label(asn)}: ${n}`} style={{ flex: n, background: `var(--c${slot(asn)})` }} />)}
              </span>
              <span className="region-legend" title={g.carriers.map(([asn, n]) => `${label(asn)} ${n}`).join(', ')}>
                <span><b style={{ background: `var(--c${slot(g.carriers[0][0])})` }} />{label(g.carriers[0][0])} {g.carriers[0][1]}</span>
                {g.carriers.length > 1 && <span className="muted more">+{g.carriers.length - 1} more</span>}
              </span>
            </button>
          ))}
          <div className="muted" style={{ fontSize: 11, marginTop: 10 }}>Each bar shows how a region's targets are split across carriers. A single colour means the whole region rides one network.</div>
        </section>
      )}
      <p className="muted" style={{ fontSize: 12 }}><Link to="/">← Overview</Link></p>
    </div>
  );
}
