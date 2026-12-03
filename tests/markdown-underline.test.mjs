import test from 'node:test';
import assert from 'node:assert/strict';
import MarkdownIt from 'markdown-it';
import underlinePlugin from '../scripts/markdown-underline.mjs';

const md = new MarkdownIt({ html: false, linkify: true }).use(underlinePlugin);

test('++testo++ diventa sottolineato, senza segni +', () => {
  assert.equal(md.renderInline('++ciao++'), '<u>ciao</u>');
  assert.equal(md.renderInline('**++CON IL PATROCINIO++**'), '<strong><u>CON IL PATROCINIO</u></strong>');
});

test('sottolineato dentro un link e combinato con grassetto', () => {
  assert.equal(md.renderInline('[**++PREISCRIZIONI IN VESUS++**](https://vesus.org/x)'), '<a href="https://vesus.org/x"><strong><u>PREISCRIZIONI IN VESUS</u></strong></a>');
});

test('i più isolati e i calcoli restano testo', () => {
  assert.equal(md.renderInline('2 + 2 = 4'), '2 + 2 = 4');
  assert.equal(md.renderInline('C++ e C++'), 'C++ e C++');
});
