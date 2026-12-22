'use strict';

const bcrypt = require('bcrypt');
const { getDb } = require('../db/db');
const { createLimiter } = require('./ratelimit');
const { audit } = require('./audit');

// Every place that checks an account's password counts failures here, so the sign-in form and the
// "confirm your password" prompts share one allowance per account
const WINDOW = 15 * 60 * 1000;
const userLimiter = createLimiter({ max: 8, windowMs: WINDOW });

function limited(reply, ...checks) {
  const hit = checks.map((c) => c.limiter.check(c.key)).find((r) => !r.allowed);
  if (!hit) return false;
  reply.status(429).send({ error: 'Too many failed attempts. Please wait and try again.', retryAfter: hit.retryAfter });
  return true;
}

// Count an attempt BEFORE the (slow, async) password check and take it back if it succeeds. Counting
// only afterwards let a burst of parallel requests all pass the check before any failure was recorded.
const reserve = (...checks) => checks.forEach((c) => c.limiter.fail(c.key));
const release = (...checks) => checks.forEach((c) => c.limiter.undo(c.key));

/**
 * Managing accounts needs the signed-in admin's own password: an unlocked screen or a stolen session must
 * not be enough to add an account or take over someone else's. Sends the reply itself when refused.
 */
async function confirmPassword(req, reply) {
  const password = req.body && req.body.current_password;
  if (typeof password !== 'string' || !password || password.length > 200) {
    reply.status(400).send({ error: 'Enter your own password to confirm' });
    return false;
  }
  const key = { limiter: userLimiter, key: req.session.username.toLowerCase() };
  if (limited(reply, key)) return false;
  const me = getDb().prepare('SELECT password_hash FROM admin_users WHERE id = ?').get(req.session.userId);
  reserve(key);
  if (!me || !(await bcrypt.compare(password, me.password_hash))) {
    audit(req, 'confirm_password_failed', null);
    // 403 not 401: the UI treats 401 as "session expired" and bounces to the login page
    reply.status(403).send({ error: 'Your password is incorrect' });
    return false;
  }
  release(key);
  return true;
}

module.exports = { WINDOW, userLimiter, limited, reserve, release, confirmPassword };
