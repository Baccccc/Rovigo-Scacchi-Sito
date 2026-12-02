import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { isMap, isScalar, isSeq, parse, parseDocument } from 'yaml';

// Se un file media viene spostato o rinominato dal CMS, i contenuti che lo citano
// restano con il vecchio percorso. Qui si ritrova il file in due passi:
// 1. la cronologia git dice dove è finito (rinomina o spostamento esatto, anche con
//    più file dello stesso nome; vale anche se il file è stato cancellato e ricaricato
//    uguale in un'altra cartella);
// 2. se la cronologia non c'è o non sa, si cerca lo stesso nome in public/media e,
//    se ce n'è uno solo, si usa quel percorso.
// Se resta più di una scelta, non si indovina: si segnala il link con i candidati.
// Senza cronologia (clone superficiale o niente git) il passo 2 funziona da solo.
//
// Uso da terminale:
//   node scripts/media-heal.mjs           mostra cosa cambierebbe (non scrive)
//   node scripts/media-heal.mjs --write   riscrive i file content/**/*.yaml

const walk = dir => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
  : [];

const nfc = value => value.normalize('NFC');

export function indexMedia(root) {
  const publicDir = path.join(root, 'public');
  const byName = new Map();
  const all = new Set();
  const byUrl = new Map();
  for (const file of walk(path.join(publicDir, 'media'))) {
    const url = '/' + path.relative(publicDir, file).split(path.sep).join('/');
    all.add(nfc(url));
    byUrl.set(nfc(url), url);
    const name = nfc(path.posix.basename(url));
    byName.set(name, [...(byName.get(name) || []), url]);
  }
  return { root, byName, all, byUrl };
}

const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };

// ---------- Cronologia git ----------

const RAW_LINE = /^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) ([A-Z])\d*\t([^\t]+)(?:\t([^\t]+))?$/;

// Legge gli eventi sui file di public/media, dal più vecchio al più nuovo.
// Senza git o senza cronologia restituisce una lista vuota, senza errori.
export function readMediaEvents(root) {
  const run = spawnSync('git', ['-c', 'core.quotepath=false', '-c', 'diff.renameLimit=10000', 'log', '--raw', '--no-abbrev', '-M', '--reverse', '--relative', '--format=', '--', 'public/media'],
    { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  if (run.error || run.status !== 0 || !run.stdout) return [];
  const unquote = value => value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1).replace(/\\(["\\])/g, '$1') : value;
  const events = [];
  for (const line of run.stdout.split('\n')) {
    const match = RAW_LINE.exec(line.replace(/\r$/, ''));
    if (!match) continue;
    const [, oldBlob, newBlob, kind, first, second] = match;
    if (kind === 'R') events.push({ kind, from: nfc(unquote(first)), to: nfc(unquote(second)), blob: oldBlob });
    else if (kind === 'D') events.push({ kind, path: nfc(unquote(first)), blob: oldBlob });
    else if (kind === 'A') events.push({ kind, path: nfc(unquote(first)), blob: newBlob });
  }
  return events;
}

// Riduce gli eventi a due mappe: dove è stato rinominato un file e quale contenuto aveva
// l'ultima volta che è sparito dal suo percorso.
export function buildHistory(events) {
  const renamed = new Map();
  const removed = new Map();
  for (const event of events) {
    if (event.kind === 'A') { renamed.delete(event.path); removed.delete(event.path); }
    else if (event.kind === 'D') { renamed.delete(event.path); removed.set(event.path, event.blob); }
    else if (event.kind === 'R') { renamed.delete(event.to); removed.delete(event.to); renamed.set(event.from, event.to); removed.set(event.from, event.blob); }
  }
  return { renamed, removed };
}

const gitBlobHash = file => {
  const content = fs.readFileSync(file);
  return crypto.createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
};

function history(index) {
  if (!index.history) index.history = buildHistory(readMediaEvents(index.root));
  return index.history;
}

function currentHashes(index) {
  if (!index.hashes) {
    index.hashes = new Map();
    for (const url of index.byUrl.values()) {
      const hash = gitBlobHash(path.join(index.root, 'public', url));
      index.hashes.set(hash, [...(index.hashes.get(hash) || []), url]);
    }
  }
  return index.hashes;
}

// Chiede alla cronologia dove è finito un file. Risposta: { path } se è certo,
// { candidates } se i file possibili sono più d'uno, null se la cronologia non sa.
function lookInHistory(decoded, index) {
  const { renamed, removed } = history(index);
  const key = decoded.replace(/^\//, 'public/');
  let current = key;
  const seen = new Set([key]);
  while (renamed.has(current) && !seen.has(renamed.get(current))) { current = renamed.get(current); seen.add(current); }
  const asUrl = repoPath => '/' + repoPath.replace(/^public\//, '');
  if (current !== key) {
    const found = index.byUrl.get(asUrl(current));
    if (found) return { path: found };
  }
  const blob = removed.get(current);
  if (!blob) return null;
  const same = currentHashes(index).get(blob) || [];
  if (same.length === 1) return { path: same[0] };
  if (same.length > 1) {
    const name = path.posix.basename(current);
    const sameName = same.filter(url => nfc(path.posix.basename(url)) === name);
    return sameName.length === 1 ? { path: sameName[0] } : { candidates: same };
  }
  return null;
}

// ---------- Risoluzione di un percorso ----------

// status: 'ok' (il file c'è), 'fixed' (trovato: vedi path e via), 'ambiguous' (vedi candidates),
// 'missing' (non si trova da nessuna parte).
export function resolveMedia(value, index) {
  if (typeof value !== 'string' || !value.startsWith('/media/')) return { status: 'ok' };
  const decoded = nfc(decode(value));
  if (index.all.has(decoded)) return { status: 'ok' };
  const found = lookInHistory(decoded, index);
  if (found?.path) return { status: 'fixed', path: found.path, via: 'cronologia' };
  if (found?.candidates) return { status: 'ambiguous', candidates: found.candidates };
  const candidates = index.byName.get(path.posix.basename(decoded)) || [];
  if (candidates.length === 1) return { status: 'fixed', path: candidates[0], via: 'nome' };
  return candidates.length ? { status: 'ambiguous', candidates } : { status: 'missing' };
}

// Restituisce il percorso corretto, oppure null se non serve o non è possibile cambiarlo.
export function findMovedMedia(value, index) {
  const result = resolveMedia(value, index);
  return result.status === 'fixed' ? result.path : null;
}

// ---------- Correzione di valori e testi ----------

// Un link dentro un testo (per esempio un'immagine nel corpo di una notizia).
const PATH_IN_TEXT = /\/media\/[^\s)"'<>\]\\?#]+/g;
const isPathValue = value => typeof value === 'string' && value.startsWith('/media/') && !/[\r\n]/.test(value);
const encodeInText = value => value.replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');

function fixPath(value, key, index, { onFix, onAmbiguous, encodeKeys }) {
  const result = resolveMedia(value, index);
  if (result.status === 'ambiguous') onAmbiguous?.(value, result.candidates);
  if (result.status !== 'fixed') return value;
  const fixed = encodeKeys.includes(key) ? result.path.replace(/ /g, '%20') : result.path;
  onFix?.(value, fixed, result.via);
  return fixed;
}

function fixText(text, index, { onFix, onAmbiguous }) {
  return text.replace(PATH_IN_TEXT, link => {
    const result = resolveMedia(link, index);
    if (result.status === 'ambiguous') onAmbiguous?.(link, result.candidates);
    if (result.status !== 'fixed') return link;
    const fixed = encodeInText(result.path);
    onFix?.(link, fixed, result.via);
    return fixed;
  });
}

// Corregge in place tutti i percorsi /media/ spostati dentro un oggetto YAML già letto
// (valori interi e link dentro i testi). Le chiavi "from" dei redirect sono vecchi
// indirizzi da non toccare: si saltano.
export function healMediaPaths(node, index, { onFix = () => {}, onAmbiguous = () => {}, encodeKeys = ['to'], skipKeys = ['from'] } = {}) {
  const hooks = { onFix, onAmbiguous, encodeKeys };
  let count = 0;
  const counted = { ...hooks, onFix: (...args) => { count += 1; onFix(...args); } };
  const visit = (value, key) => {
    if (Array.isArray(value)) { value.forEach((item, position) => { const next = visit(item, key); if (next !== item) value[position] = next; }); return value; }
    if (value && typeof value === 'object') {
      for (const [name, child] of Object.entries(value)) {
        if (skipKeys.includes(name)) continue;
        const next = visit(child, name);
        if (next !== child) value[name] = next;
      }
      return value;
    }
    if (typeof value !== 'string' || !value.includes('/media/')) return value;
    return isPathValue(value) ? fixPath(value, key, index, counted) : fixText(value, index, counted);
  };
  visit(node, '');
  return count;
}

// ---------- Riscrittura dei file YAML ----------

// Riscrive il testo di un file cambiando SOLO i percorsi sbagliati, per sostituzione
// di testo: formato, ordine delle chiavi, virgolette e fine riga (CRLF o LF) restano uguali.
// Restituisce { text, fixes, problem }. Se il risultato non è identico a quello atteso
// (riletto con il parser), non propone nulla e spiega il problema.
export function rewriteYamlText(text, index, { skipKeys = ['from'], encodeKeys = ['to'], onAmbiguous = () => {} } = {}) {
  const doc = parseDocument(text);
  if (doc.errors.length) return { text, fixes: [], problem: 'file non leggibile come YAML' };
  const fixes = [];
  const hooks = { encodeKeys, onAmbiguous, onFix: (from, to) => fixes.push([from, to]) };
  const edits = [];
  const visit = (node, key) => {
    if (isMap(node)) { for (const pair of node.items) { const name = isScalar(pair.key) ? pair.key.value : ''; if (!skipKeys.includes(name)) visit(pair.value, name); } return; }
    if (isSeq(node)) { node.items.forEach(item => visit(item, key)); return; }
    if (!isScalar(node) || typeof node.value !== 'string' || !node.value.includes('/media/') || !node.range) return;
    const [start, end] = node.range;
    const raw = text.slice(start, end);
    let next = raw;
    if (isPathValue(node.value)) {
      const fixed = fixPath(node.value, key, index, hooks);
      if (fixed !== node.value && raw.includes(node.value)) {
        const escaped = node.type === 'QUOTE_DOUBLE' ? JSON.stringify(fixed).slice(1, -1) : node.type === 'QUOTE_SINGLE' ? fixed.replace(/'/g, "''") : fixed;
        next = raw.replace(node.value, () => escaped);
      }
    } else next = fixText(raw, index, hooks);
    if (next !== raw) edits.push({ start, end, next });
  };
  visit(doc.contents, '');
  if (!edits.length) return { text, fixes, problem: null };
  let result = text;
  for (const edit of edits.sort((a, b) => b.start - a.start)) result = result.slice(0, edit.start) + edit.next + result.slice(edit.end);
  const expected = parse(text);
  healMediaPaths(expected, index, { encodeKeys, skipKeys });
  let actual;
  try { actual = parse(result); } catch { return { text, fixes: [], problem: 'il risultato non è più YAML valido' }; }
  if (!isDeepStrictEqual(actual, expected)) return { text, fixes: [], problem: 'il testo riscritto non coincide con il risultato atteso' };
  return { text: result, fixes, problem: null };
}

export function healContentFiles(root, { write = false, log = console.log } = {}) {
  const index = indexMedia(root);
  const files = walk(path.join(root, 'content')).filter(file => /\.ya?ml$/i.test(file));
  let changedFiles = 0;
  let changedLinks = 0;
  for (const file of files) {
    const name = path.relative(root, file).split(path.sep).join('/');
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('/media/')) continue;
    const ambiguous = new Map();
    const result = rewriteYamlText(text, index, { onAmbiguous: (link, candidates) => ambiguous.set(link, candidates) });
    for (const [link, candidates] of ambiguous) log(`Da sistemare a mano: in ${name} il link ${link} potrebbe essere uno di questi file: ${candidates.join(', ')}`);
    if (result.problem) { log(`Non riscrivo ${name}: ${result.problem}.`); continue; }
    if (result.text === text) continue;
    changedFiles += 1;
    changedLinks += result.fixes.length;
    for (const [from, to] of result.fixes) log(`${name}: ${from} → ${to}`);
    if (write) fs.writeFileSync(file, result.text);
  }
  log(`${write ? 'Riscritti' : 'Da riscrivere'}: ${changedLinks} link in ${changedFiles} file.`);
  return { changedFiles, changedLinks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  healContentFiles(root, { write: process.argv.includes('--write') });
}
