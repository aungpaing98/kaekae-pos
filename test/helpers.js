import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { openDb } from '../src/db.js';

const opened = [];

// Runs once when the test file finishes.
after(() => {
  for (const { db, file } of opened) {
    db.close();
    // Best effort: Windows can keep the file locked for a moment after close.
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        rmSync(file + suffix, { force: true });
      } catch {}
    }
  }
});

// A fresh database file per call. (libSQL's transactions open a new connection, which loses ':memory:' data.)
export async function testDb() {
  const file = path.join(tmpdir(), `pos-test-${randomUUID()}.db`);
  const db = await openDb(`file:${file}`);
  opened.push({ db, file });
  return db;
}
