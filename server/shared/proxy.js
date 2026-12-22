'use strict';

const net = require('net');

/**
 * Which proxies may tell us the real client IP (X-Forwarded-For).
 *
 * Trusting EVERY hop ("trustProxy: true") lets any client choose its own IP by sending the
 * header, which defeats rate limiting and falsifies the audit log. Instead only the
 * connection from the local Cloudflare Tunnel daemon is trusted, so the address Cloudflare
 * appended is what we use. Override with TRUSTED_PROXIES=ip,ip,... if cloudflared runs on
 * another machine.
 */
function trustedProxies() {
  if (process.env.TRUSTED_PROXIES) return process.env.TRUSTED_PROXIES.split(',').map((s) => s.trim()).filter(Boolean);
  if (process.env.TRUST_CF_HEADERS === 'true') return ['127.0.0.1', '::1'];
  return false;
}

/**
 * The key that rate limits count a client under. One IPv6 customer controls at least a whole /64, so
 * counting single addresses would hand them a fresh allowance for every address they pick.
 */
function clientKey(ip) {
  const addr = String(ip || '').split('%')[0];
  const mapped = addr.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  if (net.isIP(addr) !== 6) return addr;
  const [head, tail] = addr.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) while (groups.length < 8 - (tail ? tail.split(':').length : 0)) groups.push('0');
  return `${[...groups, ...(tail ? tail.split(':') : [])].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

module.exports = { trustedProxies, clientKey };
