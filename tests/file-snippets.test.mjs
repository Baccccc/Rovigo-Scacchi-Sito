import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import { parse } from 'yaml';
import { collectSnippets, replaceSnippets, START, END } from '../scripts/file-snippets.mjs';
import fileLinksPlugin from '../scripts/markdown-file-links.mjs';

const root = path.resolve(import.meta.dirname, '..');
const config = parse(fs.readFileSync(path.join(root, '.pages.yml'), 'utf8'));

function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snippets-'));
  for (const file of files) { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), 'x'); }
  return dir;
}

test('ogni file diventa una voce con nome, libreria e link pronto', () => {
  const dir = fixture(['public/media/documents/Statuti/Statuto del circolo.pdf', 'public/media/documents/Modulo_iscrizione (1).docx', 'public/media/documents/.gitkeep', 'public/media/documents/x.exe', 'public/media/images/Foto.jpg', 'public/media/pgn/Partita.pgn']);
  const snippets = collectSnippets(dir, config.media);
  assert.deepEqual(snippets.map(item => item.label), [
    'Modulo_iscrizione (1).docx · Tutti i documenti',
    'Statuto del circolo.pdf · Tutti i documenti / Statuti',
    'Partita.pgn · Partite PGN',
    'Foto.jpg · Immagini',
  ]);
  assert.equal(snippets[1].source, '[Statuto del circolo](/media/documents/Statuti/Statuto%20del%20circolo.pdf)');
  assert.equal(snippets[0].source, '[Modulo iscrizione (1)](/media/documents/Modulo_iscrizione%20%281%29.docx)');
  const md = new MarkdownIt().use(fileLinksPlugin, { resolve: () => '' });
  assert.equal(md.renderInline(snippets[0].source), '<a href="/media/documents/Modulo_iscrizione%20%281%29.docx">Modulo iscrizione (1)</a>');
  fs.rmSync(dir, { recursive: true });
});

test('le voci rispettano lo schema degli snippet di Pages CMS 3', () => {
  const lists = [];
  const visit = node => { if (Array.isArray(node)) node.forEach(visit); else if (node && typeof node === 'object') { if (node.type === 'rich-text') lists.push(node.options?.snippets); Object.values(node).forEach(visit); } };
  visit(config.content);
  assert.ok(lists.length >= 12);
  for (const list of lists) {
    assert.ok(Array.isArray(list) && list.length > 0);
    for (const item of list) {
      assert.deepEqual(Object.keys(item).sort(), ['format', 'label', 'source']);
      assert.ok(item.label.trim() && item.source.trim());
      assert.ok(['markdown', 'html'].includes(item.format));
    }
  }
});

test('l’elenco si riscrive solo tra i commenti INIZIO e FINE', () => {
  const text = `a:\n  snippets: &file_snippets\n    ${START}\n    - label: "vecchio"\n      source: "x"\n      format: markdown\n    ${END}\nb: 1\n`;
  const next = replaceSnippets(text, [{ label: 'nuovo', source: '[n](/media/n.pdf)', format: 'markdown' }]);
  assert.equal(next, `a:\n  snippets: &file_snippets\n    ${START}\n    - label: "nuovo"\n      source: "[n](/media/n.pdf)"\n      format: markdown\n    ${END}\nb: 1\n`);
  assert.deepEqual(parse(replaceSnippets(text, [])).a.snippets, []);
  assert.throws(() => replaceSnippets('a: 1\n', []));
});
