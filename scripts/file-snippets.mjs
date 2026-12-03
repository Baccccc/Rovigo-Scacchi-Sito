// Elenco dei file caricati per il menu «/» dell'editor di testo (snippet di Pages CMS 3).
//
// Nel testo si scrive / seguito da una parola del nome del file (es. /statuto): il CMS
// mostra i file che la contengono e, scelto uno, inserisce un link già pronto
// [Statuto del circolo](/media/documents/Statuti/Statuto%20del%20circolo.pdf).
// Le parole del link si possono poi cambiare come qualsiasi testo.
//
// L'elenco sta in .pages.yml, tra i due commenti INIZIO/FINE, una volta sola: gli altri
// campi di testo lo riusano con l'alias *file_snippets. Lo aggiorna il workflow
// «Aggiorna il menu / dei file» dopo ogni caricamento. Pages CMS 2.1.8 ignora l'opzione.
//
// Uso da terminale:
//   node scripts/file-snippets.mjs           dice se l'elenco è da aggiornare (non scrive)
//   node scripts/file-snippets.mjs --write   riscrive l'elenco in .pages.yml
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';

const here = path.dirname(fileURLToPath(import.meta.url));
export const START = '# INIZIO elenco file per il menu / (scritto da scripts/file-snippets.mjs, non modificare a mano)';
export const END = '# FINE elenco file per il menu /';

const walk = dir => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
  : [];

const quote = value => JSON.stringify(value);
const escapeLabel = value => value.replace(/([\\[\]*_`<>])/g, '\\$1');
const encodePath = value => value.split('/').map(part => encodeURIComponent(part).replace(/[()']/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');

// Un elemento per file, nell'ordine delle librerie di .pages.yml (documenti prima delle foto).
export function collectSnippets(root, media) {
  const order = ['documents', 'pgn', 'videos', 'images'];
  const libraries = [...media].sort((a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99));
  const snippets = [];
  for (const library of libraries) {
    const base = path.join(root, library.input);
    const allowed = new Set((library.extensions || []).map(ext => ext.toLowerCase()));
    const files = walk(base)
      .map(file => path.relative(base, file).split(path.sep).join('/'))
      .filter(file => !file.split('/').some(part => part.startsWith('.')))
      .filter(file => !allowed.size || allowed.has(path.posix.extname(file).slice(1).toLowerCase()))
      .map(file => file.normalize('NFC'))
      .sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }) || a.localeCompare(b));
    for (const file of files) {
      const name = path.posix.basename(file);
      const folder = path.posix.dirname(file);
      const text = name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() || name;
      snippets.push({
        label: `${name} · ${library.label}${folder === '.' ? '' : ` / ${folder}`}`,
        source: `[${escapeLabel(text)}](${library.output.replace(/\/$/, '')}/${encodePath(file)})`,
        format: 'markdown',
      });
    }
  }
  return snippets;
}

export function renderSnippets(snippets, indent) {
  const pad = ' '.repeat(indent);
  return snippets.map(item => `${pad}- label: ${quote(item.label)}\n${pad}  source: ${quote(item.source)}\n${pad}  format: ${item.format}`).join('\n');
}

// Sostituisce le righe tra INIZIO e FINE, con il rientro del commento INIZIO.
export function replaceSnippets(text, snippets) {
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < start || text.indexOf(START, start + 1) >= 0) throw new Error('In .pages.yml mancano i commenti INIZIO/FINE dell’elenco file, o sono doppi.');
  const lineStart = text.lastIndexOf('\n', start) + 1;
  const indent = start - lineStart;
  const afterStart = text.indexOf('\n', start) + 1;
  const endLine = text.lastIndexOf('\n', end) + 1;
  const body = snippets.length ? renderSnippets(snippets, indent) + '\n' : `${' '.repeat(indent)}[]\n`;
  return text.slice(0, afterStart) + body + text.slice(endLine);
}

function main() {
  const root = path.join(here, '..');
  const file = path.join(root, '.pages.yml');
  const text = fs.readFileSync(file, 'utf8');
  const snippets = collectSnippets(root, parse(text).media);
  const next = replaceSnippets(text, snippets);
  if (next === text) { console.log(`Elenco file del menu / già aggiornato (${snippets.length} file).`); return; }
  if (!process.argv.includes('--write')) { console.log(`Elenco file del menu / da aggiornare (${snippets.length} file). Usa --write.`); return; }
  fs.writeFileSync(file, next);
  console.log(`Elenco file del menu / aggiornato: ${snippets.length} file.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
