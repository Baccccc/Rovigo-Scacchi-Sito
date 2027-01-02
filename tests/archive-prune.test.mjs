import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pruneArchive } from '../scripts/archive-prune.mjs';

test('tiene solo le ultime 3 build e non tocca il resto', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'archivio-'));
  const builds = [1, 2, 3, 4, 5].map(day => `build-2026-01-0${day}T10-00-00-000Z`);
  for (const name of [...builds, 'appunti']) fs.mkdirSync(path.join(root, name));
  fs.writeFileSync(path.join(root, builds[0], 'index.html'), 'x');
  pruneArchive(root);
  assert.deepEqual(fs.readdirSync(root).sort(), ['appunti', ...builds.slice(2)]);
  pruneArchive(root);
  assert.equal(fs.readdirSync(root).length, 4);
});
