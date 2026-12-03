import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { safeUrl } from '../scripts/urls.mjs';
import { root } from '../scripts/cms-contract.mjs';

test('i percorsi con spazi e accenti non vengono scartati', () => {
  assert.equal(safeUrl('/media/images/Stemma_comune ridotto per sito.jpg'), '/media/images/Stemma_comune%20ridotto%20per%20sito.jpg');
  assert.equal(safeUrl('/media/documents/Documenti tornei/2026 - BANDO.pdf'), '/media/documents/Documenti%20tornei/2026%20-%20BANDO.pdf');
  assert.equal(safeUrl('/media/a%20b.jpg'), '/media/a%20b.jpg');
  assert.equal(safeUrl('/media/è.pdf'), '/media/%C3%A8.pdf');
});

test('gli indirizzi pericolosi o malformati restano esclusi', () => {
  for (const bad of ['//evil.example/x', 'javascript:alert(1)', 'http://example.com', '/a"b', '', null]) assert.equal(safeUrl(bad), '');
});

// Rete di sicurezza: ogni percorso /media/ scritto nei contenuti deve arrivare nella pagina.
test('tutti i percorsi media dei contenuti reali sono utilizzabili dal sito', () => {
  const bad = [];
  const walk = (value, file) => {
    if (typeof value === 'string') { if (value.startsWith('/media/') && !safeUrl(value)) bad.push(`${file}: ${value}`); }
    else if (Array.isArray(value)) value.forEach(item => walk(item, file));
    else if (value && typeof value === 'object') Object.values(value).forEach(item => walk(item, file));
  };
  const dir = path.join(root, 'content');
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    if (!/\.ya?ml$/.test(file)) continue;
    walk(parse(fs.readFileSync(path.join(dir, file), 'utf8')), file);
  }
  assert.deepEqual(bad, []);
});
