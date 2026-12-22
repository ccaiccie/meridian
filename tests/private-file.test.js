'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { freshDb } = require('./helpers');

const db = freshDb();
const file = process.env.DATABASE_PATH;
const { snapshotDb, denyOthers } = require('../server/shared/private-file');
const mode = (f) => fs.statSync(f).mode & 0o777;

test('a new database and its snapshots are owner-only, and a snapshot never overwrites a file', () => {
  for (const f of [file, `${file}-wal`]) assert.equal(mode(f), 0o600, f);
  const snap = path.join(path.dirname(file), 'snap.db');
  snapshotDb(db, snap);
  assert.equal(mode(snap), 0o600);
  assert.throws(() => snapshotDb(db, snap), /EEXIST/);
});

test('denyOthers tightens a default-umask file but keeps deliberate group sharing', () => {
  const f = path.join(path.dirname(file), 'perm');
  fs.writeFileSync(f, '');
  for (const [before, after] of [[0o644, 0o600], [0o600, 0o600], [0o664, 0o660], [0o660, 0o660]]) {
    fs.chmodSync(f, before);
    denyOthers(f);
    assert.equal(mode(f), after, before.toString(8));
  }
});
