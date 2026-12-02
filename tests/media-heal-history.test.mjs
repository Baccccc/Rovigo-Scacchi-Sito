import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { healContentFiles, healMediaPaths, indexMedia, resolveMedia, rewriteYamlText } from '../scripts/media-heal.mjs';

// Ogni prova usa un vero repository git in una cartella temporanea.
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'media-heal-git-'));
  const git = (...args) => { const run = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }); assert.equal(run.status, 0, run.stderr); return run.stdout; };
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'prova@example.com');
  git('config', 'user.name', 'Prova');
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.autocrlf', 'false');
  const write = (file, content) => { const full = path.join(root, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, content); };
  const move = (from, to) => { fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true }); fs.renameSync(path.join(root, from), path.join(root, to)); };
  const commit = message => { git('add', '-A'); git('commit', '-q', '-m', message); };
  return { root, git, write, move, commit, remove: file => fs.rmSync(path.join(root, file)) };
}

test('una rinomina nella cronologia ritrova il file anche con due file dello stesso nome', () => {
  const r = repo();
  r.write('public/media/documents/Regolamento.pdf', 'versione A');
  r.write('public/media/documents/2024/Regolamento.pdf', 'versione B');
  r.commit('Nuovi file');
  r.move('public/media/documents/Regolamento.pdf', 'public/media/documents/2023/Regolamento.pdf');
  r.commit('Rinominato: Regolamento.pdf → 2023/Regolamento.pdf');
  const index = indexMedia(r.root);
  assert.deepEqual(resolveMedia('/media/documents/Regolamento.pdf', index), { status: 'fixed', path: '/media/documents/2023/Regolamento.pdf', via: 'cronologia' });
});

test('due spostamenti di fila: si segue tutta la strada', () => {
  const r = repo();
  r.write('public/media/images/foto.jpg', 'immagine');
  r.commit('Nuovo file');
  r.move('public/media/images/foto.jpg', 'public/media/images/vecchie/foto.jpg');
  r.commit('Spostato');
  r.move('public/media/images/vecchie/foto.jpg', 'public/media/images/2024/foto-nuova.jpg');
  r.commit('Rinominato');
  const result = resolveMedia('/media/images/foto.jpg', indexMedia(r.root));
  assert.equal(result.path, '/media/images/2024/foto-nuova.jpg');
});

test('cartella intera spostata: ogni file va al suo posto, anche se i nomi sono uguali', () => {
  const r = repo();
  r.write('public/media/documents/a/Verbale.pdf', 'uno');
  r.write('public/media/documents/b/Verbale.pdf', 'due');
  r.commit('Nuovi file');
  r.move('public/media/documents/a/Verbale.pdf', 'public/media/documents/archivio/a/Verbale.pdf');
  r.move('public/media/documents/b/Verbale.pdf', 'public/media/documents/archivio/b/Verbale.pdf');
  r.commit('Riordino');
  const index = indexMedia(r.root);
  assert.equal(resolveMedia('/media/documents/a/Verbale.pdf', index).path, '/media/documents/archivio/a/Verbale.pdf');
  assert.equal(resolveMedia('/media/documents/b/Verbale.pdf', index).path, '/media/documents/archivio/b/Verbale.pdf');
});

test('file cancellato e ricaricato uguale altrove: lo ritrova dal contenuto', () => {
  const r = repo();
  r.write('public/media/documents/Statuto.pdf', 'testo dello statuto');
  r.write('public/media/documents/altro/Statuto.pdf', 'un altro statuto');
  r.commit('Nuovi file');
  r.remove('public/media/documents/Statuto.pdf');
  r.commit('Eliminato: Statuto.pdf');
  r.write('public/media/documents/leggi/Statuto-2006.pdf', 'testo dello statuto');
  r.commit('Nuovo file: Statuto-2006.pdf');
  assert.deepEqual(resolveMedia('/media/documents/Statuto.pdf', indexMedia(r.root)), { status: 'fixed', path: '/media/documents/leggi/Statuto-2006.pdf', via: 'cronologia' });
});

test('senza cronologia (nessun git) funziona il nome unico, come prima', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'media-heal-nogit-'));
  fs.mkdirSync(path.join(root, 'public/media/documents/nuova'), { recursive: true });
  fs.writeFileSync(path.join(root, 'public/media/documents/nuova/Bando.pdf'), 'x');
  const index = indexMedia(root);
  assert.deepEqual(resolveMedia('/media/documents/Bando.pdf', index), { status: 'fixed', path: '/media/documents/nuova/Bando.pdf', via: 'nome' });
});

test('clone superficiale: nessun errore e resta il nome unico', () => {
  const r = repo();
  r.write('public/media/documents/Bando.pdf', 'x');
  r.commit('Uno');
  r.move('public/media/documents/Bando.pdf', 'public/media/documents/nuova/Bando.pdf');
  r.commit('Due');
  const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'media-heal-shallow-'));
  const run = spawnSync('git', ['clone', '-q', '--depth', '1', 'file://' + r.root.replace(/\\/g, '/'), clone], { encoding: 'utf8', windowsHide: true });
  assert.equal(run.status, 0, run.stderr);
  const result = resolveMedia('/media/documents/Bando.pdf', indexMedia(clone));
  assert.equal(result.status, 'fixed');
  assert.equal(result.path, '/media/documents/nuova/Bando.pdf');
});

test('due file con lo stesso nome e nessuna cronologia utile: segnala i candidati senza scegliere', () => {
  const r = repo();
  r.write('public/media/documents/2023/Modulo.pdf', 'a');
  r.write('public/media/documents/2024/Modulo.pdf', 'b');
  r.commit('Nuovi file');
  const result = resolveMedia('/media/documents/Modulo.pdf', indexMedia(r.root));
  assert.equal(result.status, 'ambiguous');
  assert.deepEqual([...result.candidates].sort(), ['/media/documents/2023/Modulo.pdf', '/media/documents/2024/Modulo.pdf']);
  const found = [];
  healMediaPaths({ file: '/media/documents/Modulo.pdf' }, indexMedia(r.root), { onAmbiguous: (link, candidates) => found.push([link, candidates.length]) });
  assert.deepEqual(found, [['/media/documents/Modulo.pdf', 2]]);
});

test('i link dentro un testo (corpo di una notizia) vengono corretti, con %20 per gli spazi', () => {
  const r = repo();
  r.write('public/media/images/Foto.jpg', 'x');
  r.commit('Nuovo');
  r.move('public/media/images/Foto.jpg', 'public/media/images/Gara 2025/Foto.jpg');
  r.commit('Spostato');
  const data = { body: 'Testo\n\n![](/media/images/Foto.jpg)\n\n[file](/media/images/Foto.jpg#x)' };
  assert.equal(healMediaPaths(data, indexMedia(r.root)), 2);
  assert.equal(data.body, 'Testo\n\n![](/media/images/Gara%202025/Foto.jpg)\n\n[file](/media/images/Gara%202025/Foto.jpg#x)');
});

test('riscrittura: cambia solo i percorsi sbagliati, tiene CRLF, ordine, virgolette e "from"', () => {
  const r = repo();
  r.write('public/media/documents/Doc.pdf', 'x');
  r.write('public/media/images/Foto.jpg', 'y');
  r.write('public/media/images/sicura.jpg', 'z');
  r.commit('Nuovi file');
  r.move('public/media/documents/Doc.pdf', 'public/media/documents/PREMIO CARLO/Doc.pdf');
  r.move('public/media/images/Foto.jpg', 'public/media/images/2025/Foto.jpg');
  r.commit('Riordino');
  const make = lines => lines.join('\r\n');
  const before = make([
    'title: Prova',
    'file: /media/documents/Doc.pdf',
    'cover: "/media/images/Foto.jpg"',
    "altra: '/media/images/sicura.jpg'",
    'body: "Ciao\\n\\n![](/media/images/Foto.jpg)"',
    'redirects:',
    '  - from: /media/documents/Doc.pdf',
    '    to: /media/documents/Doc.pdf',
    'ultima: fine',
    ''
  ]);
  const result = rewriteYamlText(before, indexMedia(r.root));
  assert.equal(result.problem, null);
  const after = make([
    'title: Prova',
    'file: /media/documents/PREMIO CARLO/Doc.pdf',
    'cover: "/media/images/2025/Foto.jpg"',
    "altra: '/media/images/sicura.jpg'",
    'body: "Ciao\\n\\n![](/media/images/2025/Foto.jpg)"',
    'redirects:',
    '  - from: /media/documents/Doc.pdf',
    '    to: /media/documents/PREMIO%20CARLO/Doc.pdf',
    'ultima: fine',
    ''
  ]);
  assert.equal(result.text, after);
  assert.equal(result.fixes.length, 4);
});

test('healContentFiles: senza --write non scrive, con --write sì, e un secondo giro non cambia più nulla', () => {
  const r = repo();
  r.write('public/media/documents/Doc.pdf', 'x');
  r.write('content/news/uno.yaml', '{\n  "file": "/media/documents/Doc.pdf"\n}\n');
  r.commit('Nuovi');
  r.move('public/media/documents/Doc.pdf', 'public/media/documents/nuova/Doc.pdf');
  r.commit('Spostato');
  const quiet = () => {};
  const file = path.join(r.root, 'content/news/uno.yaml');
  const original = fs.readFileSync(file, 'utf8');
  assert.deepEqual(healContentFiles(r.root, { write: false, log: quiet }), { changedFiles: 1, changedLinks: 1 });
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  assert.deepEqual(healContentFiles(r.root, { write: true, log: quiet }), { changedFiles: 1, changedLinks: 1 });
  assert.equal(fs.readFileSync(file, 'utf8'), '{\n  "file": "/media/documents/nuova/Doc.pdf"\n}\n');
  assert.deepEqual(healContentFiles(r.root, { write: true, log: quiet }), { changedFiles: 0, changedLinks: 0 });
});

test('i workflow: la correzione dei link non può riavviarsi e lo stato ignora i suoi commit', () => {
  const fix = fs.readFileSync('.github/workflows/correggi-link-media.yml', 'utf8');
  assert.match(fix, /branches: \[main\]/);
  assert.match(fix, /\[skip ci\]/);
  assert.match(fix, /fetch-depth: 0/);
  assert.match(fix, /media-heal\.mjs --write/);
  assert.doesNotMatch(fix, /--force|push -f/);
  const status = fs.readFileSync('.github/workflows/stato-pubblicazione.yml', 'utf8');
  assert.ok(status.includes(String.raw`--invert-grep --grep='\[skip ci\]'`));
});
