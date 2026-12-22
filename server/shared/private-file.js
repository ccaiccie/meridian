'use strict';

const fs = require('fs');

/**
 * Snapshot the live database into a new owner-only file. It holds password hashes and 2FA secrets, so
 * the file is created 0600 first (SQLite accepts an empty target) instead of being chmod-ed after the
 * copy, which would leave it readable by other local users while it is written.
 */
function snapshotDb(db, file) {
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  try {
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  } catch (err) {
    fs.rmSync(file, { force: true });
    throw err;
  }
}

/**
 * Take a database file away from other local users. Read-only group access is just the default umask
 * and goes too; group WRITE access was set up on purpose (services sharing the file) and stays. Best effort.
 */
function denyOthers(file) {
  try {
    const mode = fs.statSync(file).mode & 0o777;
    const want = mode & (mode & 0o020 ? 0o770 : 0o700);
    if (want !== mode) fs.chmodSync(file, want);
  } catch { /* missing, or owned by someone else */ }
}

module.exports = { snapshotDb, denyOthers };
