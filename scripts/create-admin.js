#!/usr/bin/env node
'use strict';

const readline = require('readline');
const { Writable } = require('stream');
const bcrypt = require('bcrypt');
require('dotenv').config({ quiet: true });
const { getDb, closeDb } = require('../server/db/db');

// Everything readline echoes goes through here, so the password can be typed without appearing on screen
let muted = false;
const output = new Writable({ write(chunk, _enc, cb) { if (!muted) process.stdout.write(chunk); cb(); } });
const rl = readline.createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY });
// Lines are queued: when both answers are piped in together, the second arrives before it is asked for and
// rl.question() would drop it, ending the script with no user and no error
const lines = [];
let waiting = null;
let closed = false;
rl.on('line', (l) => { if (waiting) { waiting(l); waiting = null; } else lines.push(l); });
rl.on('close', () => { closed = true; if (waiting) waiting(''); });
const question = (prompt) => new Promise((resolve) => {
  // As readline's own prompt, so editing the line redraws it correctly
  rl.setPrompt(prompt);
  if (!closed) rl.prompt();
  if (lines.length || closed) resolve(lines.shift() ?? ''); else waiting = resolve;
});

async function run() {
  const username = await question('Admin username: ');
  const answer = question('Admin password (not shown): ');
  muted = !!process.stdin.isTTY;
  const password = await answer;
  if (muted) process.stdout.write('\n');
  muted = false;
  rl.close();

  if (!username.trim() || !password.trim()) {
    console.error('Username and password are required.');
    process.exit(1);
  }

  if (password.length < 10) {
    console.error('Password must be at least 10 characters.');
    process.exit(1);
  }

  if (password.toLowerCase() === username.trim().toLowerCase()) {
    console.error('Password must not be the same as the username.');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  const db = getDb();

  try {
    db.prepare(
      'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)'
    ).run(username.trim(), hash);
    console.log(`Admin user "${username.trim()}" created.`);
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      console.error(`User "${username.trim()}" already exists.`);
      process.exit(1);
    }
    throw err;
  } finally {
    closeDb();
  }
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
