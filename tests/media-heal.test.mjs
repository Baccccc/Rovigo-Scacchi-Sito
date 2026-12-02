import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { healMediaPaths, indexMedia } from '../scripts/media-heal.mjs';

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'media-heal-'));
  for (const file of files) { const full = path.join(root, 'public', file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, 'x'); }
  return root;
}

test('un file spostato in una sottocartella viene ritrovato dal nome', () => {
  const index = indexMedia(project(['media/documents/STATUTO/Statuto-2006.pdf', 'media/documents/altro.pdf']));
  const data = { file: '/media/documents/Statuto-2006.pdf', list: [{ file: '/media/documents/altro.pdf' }] };
  const fixes = [];
  assert.equal(healMediaPaths(data, index, { onFix: (a, b) => fixes.push([a, b]) }), 1);
  assert.equal(data.file, '/media/documents/STATUTO/Statuto-2006.pdf');
  assert.equal(data.list[0].file, '/media/documents/altro.pdf');
  assert.deepEqual(fixes, [['/media/documents/Statuto-2006.pdf', '/media/documents/STATUTO/Statuto-2006.pdf']]);
});

test('con due file dello stesso nome non indovina: lascia il percorso e il controllo lo segnala', () => {
  const index = indexMedia(project(['media/documents/2023/Regolamento.pdf', 'media/documents/2024/Regolamento.pdf']));
  const data = { file: '/media/documents/Regolamento.pdf' };
  assert.equal(healMediaPaths(data, index), 0);
  assert.equal(data.file, '/media/documents/Regolamento.pdf');
});

test('un file che non esiste da nessuna parte resta com\'è', () => {
  const index = indexMedia(project(['media/documents/a.pdf']));
  const data = { file: '/media/documents/non-c-e.pdf' };
  assert.equal(healMediaPaths(data, index), 0);
});

test('nei redirect cambia "to" (con %20 per gli spazi) e non tocca "from"', () => {
  const index = indexMedia(project(['media/documents/PREMIO CARLO/2024/Doc.pdf']));
  const site = { redirects: [{ from: '/media/documents/2024/Doc.pdf', to: '/media/documents/Doc.pdf' }] };
  assert.equal(healMediaPaths(site, index), 1);
  assert.equal(site.redirects[0].from, '/media/documents/2024/Doc.pdf');
  assert.equal(site.redirects[0].to, '/media/documents/PREMIO%20CARLO/2024/Doc.pdf');
});

test('un percorso già corretto, anche scritto con %20, non cambia', () => {
  const index = indexMedia(project(['media/documents/PREMIO CARLO/Doc.pdf']));
  const data = { a: '/media/documents/PREMIO CARLO/Doc.pdf', b: '/media/documents/PREMIO%20CARLO/Doc.pdf' };
  assert.equal(healMediaPaths(data, index), 0);
});
