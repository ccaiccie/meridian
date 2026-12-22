// Shared formatting helpers for the public dashboard

export function fmtMs(val, d = 1) {
  if (val === null || val === undefined) return '—';
  return `${Number(val).toFixed(d)}ms`;
}
export function fmtPct(val, d = 1) {
  if (val === null || val === undefined) return '—';
  return `${Number(val).toFixed(d)}%`;
}

export function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export function fmtAgo(ts) {
  if (!ts) return null;
  const secs = Math.floor(Date.now() / 1000) - ts;
  if (secs < 60) return `${Math.max(0, secs)}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

export const fmtTs = (ts) => (ts ? new Date(ts * 1000).toLocaleString() : '—');
// Without seconds, for lists: "22 Dec, 14:05", with the year only when it isn't this one
export function fmtWhen(ts) {
  if (!ts) return '—';
  const d = new Date(ts * 1000);
  return d.toLocaleString([], {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

// A target in a maintenance window is shown as MAINTENANCE whatever its probe says
export const effectiveStatus = (t) => (t.in_maintenance ? 'MAINTENANCE' : t.status);

// Maintenance ranks below UP: one target being worked on must not repaint a healthy group
const RANK = { DOWN: 4, DEGRADED: 3, UP: 2, MAINTENANCE: 1, UNKNOWN: 0 };
export function worstStatus(targets) {
  let worst = 'UNKNOWN';
  for (const t of targets) {
    const s = effectiveStatus(t);
    if (RANK[s] > RANK[worst]) worst = s;
  }
  return worst;
}

export const STATUS_LABEL = { UP: 'Up', DEGRADED: 'Degraded', DOWN: 'Down', MAINTENANCE: 'Maintenance', UNKNOWN: 'Unknown' };

// Coloured only when a target is slower than its own 7-day average. By raw milliseconds everything on the
// other side of the world would be red all day, which says where it is and not that anything is wrong.
export const slowerThanUsual = (ms, usual) => ms != null && usual != null && ms - usual >= 5 && ms / usual >= 1.2;
export function latencyColor(ms, usual) {
  if (!slowerThanUsual(ms, usual)) return 'var(--text)';
  return ms / usual >= 2 && ms - usual >= 20 ? 'var(--danger)' : 'var(--warning)';
}
export function lossColor(pct) {
  if (pct == null) return 'var(--text-muted)';
  if (pct === 0) return 'var(--success)';
  if (pct < 5) return 'var(--warning)';
  return 'var(--danger)';
}

// Top of the axis on the small cards. One delayed packet can be 50 times the normal latency; scaled to it,
// everything else is a flat line. So the axis follows the range nearly all probes stay within, and always
// fits the main line. Returns null when nothing sticks out (the chart then picks its own axis).
export function cardCeiling(rows) {
  const highs = rows.map((r) => r.max ?? r.mid).filter((v) => v != null).sort((a, b) => a - b);
  if (highs.length < 20) return null;
  const line = Math.max(...rows.map((r) => r.mid ?? 0));
  const want = Math.max(line * 1.1, highs[Math.floor((highs.length - 1) * 0.95)] * 1.3);
  if (highs[highs.length - 1] <= want * 1.2) return null;
  const unit = 10 ** Math.floor(Math.log10(want));
  return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].find((n) => n * unit >= want) * unit;
}

// Seconds since the newest probe if that is suspiciously long ago (the probe worker has probably stopped),
// else null. The most frequently probed target sets the limit, so a site that probes every 5 minutes
// isn't told its data is old after 3.
export function staleSeconds(groups, now = Date.now()) {
  let newest = 0, interval = Infinity;
  for (const g of groups) {
    for (const t of g.targets) {
      newest = Math.max(newest, t.last_checked || 0);
      interval = Math.min(interval, t.interval_seconds || 60);
    }
  }
  if (!newest) return null;
  const age = Math.floor(now / 1000) - newest;
  return age > Math.max(180, interval * 1.5 + 60) ? age : null;
}

// navigator.clipboard only exists on https:// and localhost; plenty of installs are plain http on a LAN
export async function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const el = Object.assign(document.createElement('textarea'), { value: text });
  document.body.appendChild(el); el.select();
  const ok = document.execCommand('copy');
  el.remove();
  if (!ok) throw new Error('Copying is not available in this browser');
}
