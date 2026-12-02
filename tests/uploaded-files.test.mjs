import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { validateRecord, config, root } from '../scripts/cms-contract.mjs';
import { collectUploadedFiles, formatSize } from '../scripts/uploaded-files.mjs';

const make = files => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-caricati-'));
  for (const [name, text] of Object.entries(files)) {
    const target = path.join(dir, 'public/media/documents', name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
  return dir;
};
const media = [{ name: 'documents', label: 'Tutti i documenti', input: 'public/media/documents', output: '/media/documents', extensions: ['pdf', 'txt'] }];

test('elenca i file con indirizzo pubblico codificato, cartella e ordine naturale', () => {
  const dir = make({ 'b 10.pdf': 'x', 'b 2.pdf': 'x', 'Statuti/Nuovo è.pdf': 'xx', 'nota.docx': 'no' });
  const [group] = collectUploadedFiles(dir, media);
  assert.deepEqual(group.files.map(f => f.url), ['/media/documents/b%202.pdf', '/media/documents/b%2010.pdf', '/media/documents/Statuti/Nuovo%20%C3%A8.pdf']);
  assert.equal(group.files[2].folder, 'Statuti');
  assert.ok(!group.files.some(f => f.name === 'nota.docx'), 'estensioni non ammesse escluse');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('una cartella media che non esiste dà un elenco vuoto', () => {
  assert.deepEqual(collectUploadedFiles(os.tmpdir(), [{ ...media[0], input: 'non/esiste' }])[0].files, []);
});

test('le dimensioni sono leggibili', () => {
  assert.equal(formatSize(500), '500 B');
  assert.equal(formatSize(2048), '2 KB');
  assert.equal(formatSize(1572864), '1,5 MB');
});

test('la voce del CMS è valida, in sola lettura e punta alla pagina vera', () => {
  const section = config.content.find(c => c.name === 'uploaded_files');
  assert.ok(section.fields.length > 0 && section.fields.every(f => f.readonly === true));
  const data = parse(fs.readFileSync(path.join(root, 'content/settings/file-caricati.yaml'), 'utf8'));
  validateRecord('uploaded_files', data);
  assert.equal(data.page_address, 'https://rovigoscacchi.it/file-caricati/');
  assert.match(data.limits, /GitHub/);
});
