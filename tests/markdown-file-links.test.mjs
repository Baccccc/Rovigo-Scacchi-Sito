import test from 'node:test';
import assert from 'node:assert/strict';
import MarkdownIt from 'markdown-it';
import fileLinksPlugin, { isFileNameLink, resolveFileLink } from '../scripts/markdown-file-links.mjs';
import { safeUrl } from '../scripts/urls.mjs';

const media = [
  '/media/documents/Documenti tornei/Bando-3°-Memorial-Landi-2025-.pdf',
  '/media/documents/Statuti/Statuto del circolo.pdf',
  '/media/documents/Statuti/Regolamento.pdf',
  '/media/documents/Deliberazioni/2024/Regolamento.pdf',
  '/media/documents/Modulo_iscrizione (1).docx',
  '/media/pgn/Partita Rossi.pgn',
  '/media/images/Locandina.jpg'
];

const render = (source, problems = []) => new MarkdownIt({ linkify: true })
  .use(fileLinksPlugin, { resolve: href => { const r = resolveFileLink(href, media); if (r.url) return safeUrl(r.url); problems.push([href, r]); return ''; } })
  .renderInline(source);

test('il nome del file diventa l’indirizzo pubblico', () => {
  assert.equal(resolveFileLink('Statuto del circolo.pdf', media).url, '/media/documents/Statuti/Statuto del circolo.pdf');
  assert.equal(render('[lo statuto](Statuto del circolo.pdf)'), '<a href="/media/documents/Statuti/Statuto%20del%20circolo.pdf">lo statuto</a>');
  assert.equal(render('[partita](<Partita Rossi.pgn>)'), '<a href="/media/pgn/Partita%20Rossi.pgn">partita</a>');
  assert.equal(render('[foto](Locandina.jpg)'), '<a href="/media/images/Locandina.jpg">foto</a>');
});

test('spazi, trattini, trattini bassi, maiuscole e accenti sono equivalenti', () => {
  const bando = '/media/documents/Documenti tornei/Bando-3°-Memorial-Landi-2025-.pdf';
  for (const typed of ['Bando 3° Memorial Landi 2025.pdf', 'bando-3°-memorial-landi-2025-.pdf', 'BANDO_3°_MEMORIAL_LANDI_2025', 'Documenti-tornei/Bando 3° Memorial Landi 2025.pdf'])
    assert.equal(resolveFileLink(typed, media).url, bando, typed);
  assert.equal(resolveFileLink('Modulo iscrizione (1).docx', media).url, '/media/documents/Modulo_iscrizione (1).docx');
  assert.equal(resolveFileLink('statuto del circolò', media).url, '/media/documents/Statuti/Statuto del circolo.pdf');
});

test('il nome ambiguo chiede la cartella', () => {
  const problems = [];
  assert.equal(render('[regolamento](Regolamento.pdf)', problems), 'regolamento');
  assert.equal(problems[0][1].problem, 'ambiguous');
  assert.equal(problems[0][1].candidates.length, 2);
  assert.equal(resolveFileLink('Statuti/Regolamento.pdf', media).url, '/media/documents/Statuti/Regolamento.pdf');
  assert.equal(resolveFileLink('2024/Regolamento.pdf', media).url, '/media/documents/Deliberazioni/2024/Regolamento.pdf');
});

test('un file che non c’è lascia solo il testo', () => {
  const problems = [];
  assert.equal(render('Leggi **[il bando](Bando inesistente.pdf)** subito', problems), 'Leggi <strong>il bando</strong> subito');
  assert.equal(problems[0][1].problem, 'missing');
});

test('i link normali non cambiano', () => {
  for (const href of ['https://vesus.org/x', 'mailto:a@b.it', 'tel:+39123', '/notizie/', '#sopra', '/media/documents/Statuti/Regolamento.pdf', 'www.fsi.it'])
    assert.equal(isFileNameLink(href), false, href);
  assert.equal(render('[sito](https://vesus.org/x)'), '<a href="https://vesus.org/x">sito</a>');
  assert.equal(render('[notizie](/notizie/)'), '<a href="/notizie/">notizie</a>');
});

test('i percorsi con spazi diventano link e non testo grezzo', () => {
  assert.equal(render('**[SCARICA QUI IL BANDO](/media/documents/Documenti tornei/Bando-3°-Memorial-Landi-2025-.pdf)**'),
    '<strong><a href="/media/documents/Documenti%20tornei/Bando-3%C2%B0-Memorial-Landi-2025-.pdf">SCARICA QUI IL BANDO</a></strong>');
  assert.equal(render('[con titolo](/media/documents/Statuti/Statuto del circolo.pdf "Statuto")'),
    '<a href="/media/documents/Statuti/Statuto%20del%20circolo.pdf" title="Statuto">con titolo</a>');
  assert.equal(render('[modulo](/media/documents/Modulo_iscrizione (1).docx)'), '<a href="/media/documents/Modulo_iscrizione%20(1).docx">modulo</a>');
  assert.equal(render('[a](b c\nd)'), '[a](b c\nd)');
});

test('il nome suggerito è il più corto che indica un solo file', async () => {
  const { suggestName } = await import('../scripts/markdown-file-links.mjs');
  assert.equal(suggestName('/media/documents/Statuti/Regolamento.pdf', media), 'Statuti/Regolamento.pdf');
  assert.equal(suggestName('/media/documents/Deliberazioni/2024/Regolamento.pdf', media), '2024/Regolamento.pdf');
  assert.equal(suggestName('/media/pgn/Partita Rossi.pgn', media), 'Partita Rossi.pgn');
});
