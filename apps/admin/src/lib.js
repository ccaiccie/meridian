// Small formatting helpers shared by admin pages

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
  if (!ts) return '—';
  return `${fmtDuration(Math.floor(Date.now() / 1000) - ts)} ago`;
}

// "22 Dec, 14:05" in the reader's own locale; the year only when it isn't this one
export function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts * 1000);
  return d.toLocaleString([], {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}
export const fmtExact = (ts) => (ts ? new Date(ts * 1000).toLocaleString() : ''); // for tooltips

// <input type="datetime-local"> works in local time without a zone
export function toLocalInput(ts) {
  const d = new Date(ts * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v) => Math.floor(new Date(v).getTime() / 1000);

export const PROBE_TYPES = [
  { value: 'icmp', label: 'ICMP (ping)', hint: 'Hostname or IPv4/IPv6 address', example: '8.8.8.8' },
  { value: 'icmp6', label: 'ICMPv6 (ping, IPv6 only)', hint: 'Hostname or IPv6 address', example: '2606:4700:4700::1111' },
  { value: 'dns', label: 'DNS resolution', hint: 'Hostname to resolve', example: 'example.com' },
  { value: 'tcp', label: 'TCP port', hint: 'host:port — IPv6 as [addr]:port', example: 'example.com:443' },
  { value: 'http', label: 'HTTP(S) request', hint: 'Full URL. 2xx/3xx = up, anything else = down', example: 'https://example.com/health' },
];

// The group last used for a new target, offered again next time (unless it has since been deleted)
const LAST_GROUP_KEY = 'meridian_last_group_id';
export function lastGroup(groups) {
  let id = '';
  try { id = localStorage.getItem(LAST_GROUP_KEY) || ''; } catch { /* storage blocked */ }
  return groups.some((g) => String(g.id) === id) ? id : '';
}
export function rememberGroup(id) {
  if (!id) return;
  try { localStorage.setItem(LAST_GROUP_KEY, id); } catch { /* storage blocked */ }
}

export function downloadFile(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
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
