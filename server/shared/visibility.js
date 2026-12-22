'use strict';

// Groups and targets can be marked private (is_public = 0): they are still probed, alerted on and
// shown in the admin UI and /metrics, but never appear on the public dashboard or public API.
// A private group hides all of its targets, whatever their own flag says. Disabled targets are hidden too.

const PUBLIC_TARGET_SQL = 't.enabled = 1 AND t.is_public = 1 AND g.is_public = 1';

/** The target row if it exists AND is publicly visible, otherwise null (→ respond 404). */
function publicTarget(db, id) {
  return db.prepare(
    `SELECT t.* FROM targets t JOIN groups g ON g.id = t.group_id WHERE t.id = ? AND ${PUBLIC_TARGET_SQL}`
  ).get(id) || null;
}

function publicGroup(db, id) {
  return db.prepare('SELECT * FROM groups WHERE id = ? AND is_public = 1').get(id) || null;
}

/** Hops as the public may see them: `probes` holds every raw reply, including private router addresses. */
function publicHops(hops) {
  return (hops || []).map(({ probes: _probes, ...h }) => h);
}

module.exports = { publicHops, PUBLIC_TARGET_SQL, publicTarget, publicGroup };
