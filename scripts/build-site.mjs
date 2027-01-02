import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pruneArchive } from './archive-prune.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { Chess } from 'chess.js';
import { checkContent, collectionFiles, config, isPublished, publicUrl, root } from './cms-contract.mjs';
import { structuredData } from './seo.mjs';
import { safeUrl } from './urls.mjs';
import underlinePlugin from './markdown-underline.mjs';
import fileLinksPlugin, { resolveFileLink, suggestName } from './markdown-file-links.mjs';
import { collectDocumentArchive } from './document-archive.mjs';
import { healMediaPaths, indexMedia } from './media-heal.mjs';
import { collectUploadedFiles, formatSize } from './uploaded-files.mjs';

const dist = path.join(root, 'dist');
const styleVersion = createHash('sha256').update(fs.readFileSync(path.join(root, 'src/site.css'))).digest('hex').slice(0, 12);
const outputMarker = '.rovigo-generated';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const plain = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const canonicalBase = 'https://rovigoscacchi.it';
const attr = value => escapeHtml(value);
const link = (item, className = '') => {
  if (!item?.label || !safeUrl(item.url)) return '';
  const external = /^https:\/\//.test(item.url);
  return `<a${className ? ` class="${className}"` : ''} href="${attr(item.url)}"${external ? ' rel="noopener noreferrer"' : ''}>${escapeHtml(item.label)}</a>`;
};
const image = (src, alt, className = '', extra = '') => src && safeUrl(src)
  ? `<img src="${attr(src)}" alt="${attr(alt || '')}" loading="${extra.includes('loading=') ? 'eager' : 'lazy'}" decoding="async"${className ? ` class="${className}"` : ''}>`
  : '';
const galleryFigure = (item, eager = false) => {
  const src = safeUrl(item.image);
  if (!src) return '';
  return `<figure><a class="gallery-open" href="${attr(src)}" data-lightbox aria-label="Ingrandisci: ${attr(item.alt || 'fotografia del circolo')}">${image(src, item.alt, '', eager ? 'loading=eager' : '')}</a>${item.caption ? `<figcaption>${escapeHtml(item.caption)}</figcaption>` : ''}</figure>`;
};
// The site gallery shows every image in Media > Immagini > galleria, newest first.
// Date: a leading YYYY-MM-DD in the file name, otherwise the commit that put the file in the folder.
export const galleryFolder = 'public/media/images/galleria';
function galleryDates(folder) {
  try {
    const log = execFileSync('git', ['log', '--no-renames', '--diff-filter=A', '--format=%x00%cI', '--name-only', '--', folder], { cwd: root, encoding: 'utf8', windowsHide: true });
    const dates = new Map();
    for (const chunk of log.split('\0').slice(1)) {
      const [date, ...files] = chunk.trim().split(/\r?\n/);
      for (const file of files) if (file && !dates.has(path.basename(file))) dates.set(path.basename(file), date.slice(0, 10));
    }
    return dates;
  } catch {
    return new Map();
  }
}
export function folderPhotos(folder = galleryFolder) {
  const dir = path.join(root, folder);
  if (!fs.existsSync(dir)) return [];
  const media = config.media.find(item => item.name === 'images');
  const committed = galleryDates(folder);
  return fs.readdirSync(dir)
    .filter(name => media.extensions.includes(path.extname(name).slice(1).toLowerCase()))
    .map(name => ({ image: `${media.output}/${path.relative(path.join(root, media.input), path.join(dir, name)).split(path.sep).join('/')}`, alt: '', added_on: name.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] || committed.get(name) || '', name }))
    .sort((a, b) => b.added_on.localeCompare(a.added_on) || b.name.localeCompare(a.name));
}
export const galleryPhotos = context => {
  if (!context.galleryPhotos) context.galleryPhotos = folderPhotos();
  return context.galleryPhotos;
};
const imageCarousel = images => {
  const validImages = (images || []).filter(item => safeUrl(item.image));
  if (validImages.length !== 3) return '';
  const slides = validImages.map((item, index) => `<div class="image-carousel-slide${index === 0 ? ' is-active' : ''}" aria-hidden="${index !== 0}">${image(item.image, item.alt, 'carousel-image', index === 0 ? 'loading=eager' : '')}</div>`).join('');
  const dots = validImages.map((_, index) => `<button type="button" data-carousel-go="${index}" aria-label="Mostra foto ${index + 1}"${index === 0 ? ' aria-current="true"' : ''}></button>`).join('');
  return `<div class="image-carousel" data-image-carousel role="group" aria-label="Foto del circolo" aria-roledescription="carosello"><div class="image-carousel-slides">${slides}</div><button class="image-carousel-toggle" type="button" data-carousel-action="toggle" aria-label="Metti in pausa la rotazione delle immagini" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button><div class="image-carousel-dots">${dots}</div></div>`;
};
const heading = value => value ? `<h2 class="section-heading">${escapeHtml(value)}</h2>` : '';
const mapEmbed = (src, title) => `<div class="map-frame"><iframe src="${attr(src)}" title="${attr(title)}" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`;
const deferredVideoEmbed = (src, title, provider) => `<div class="external-embed" data-external-embed data-src="${attr(src)}" data-title="${attr(title)}" data-kind="video"><div class="external-embed-prompt"><p>${provider} viene caricato solo quando scegli di aprirlo. Il servizio esterno può ricevere dati di navigazione.</p><button type="button" class="button" data-load-embed>Carica il video</button><a href="/cookie/">Informazioni sui cookie</a></div></div>`;
const limit = (items, n) => items.slice(0, Number.isFinite(n) ? Math.max(0, n) : 6);
const dateIt = (value, timezone = 'Europe/Rome') => {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: timezone }).format(date);
};
// Link nel testo scritti col solo nome del file (vedi scripts/markdown-file-links.mjs).
// I problemi si legano alla pagina in costruzione e finiscono nel log come avvisi,
// che «Stato del sito» mostra nel CMS (scripts/publication-status.mjs).
let fileLinkMedia = null;
const fileLinkProblems = new Map();
let pendingLinkProblems = [];
const safeDecode = value => { try { return decodeURIComponent(value); } catch { return value; } };
const resolveTextFileLink = href => {
  if (!fileLinkMedia) return href;
  const result = resolveFileLink(href, fileLinkMedia);
  if (result.url) return safeUrl(result.url);
  const name = safeDecode(href);
  if (!fileLinkProblems.has(name)) fileLinkProblems.set(name, { candidates: result.candidates, pages: [] });
  pendingLinkProblems.push(name);
  return '';
};
const flushLinkProblems = (url, title) => {
  for (const name of new Set(pendingLinkProblems)) fileLinkProblems.get(name).pages.push({ url, title });
  pendingLinkProblems = [];
};
export function linkProblemMessages(problems, media) {
  return [...problems].map(([name, { candidates, pages }]) => {
    const where = pages.length ? pages.slice(0, 3).map(page => `«${page.title}» (${page.url})`).join(', ') + (pages.length > 3 ? ` e altre ${pages.length - 3} pagine` : '') : 'un testo';
    return candidates.length
      ? `Avviso link nel testo: in ${where} il link «${name}» corrisponde a più file. Scrivi uno di questi nomi: ${candidates.map(url => `«${suggestName(url, media)}»`).join(' oppure ')}.`
      : `Avviso link nel testo: in ${where} il link «${name}» non corrisponde a nessun file caricato. Controlla il nome nella libreria, oppure scrivi / nel testo e scegli il file dall'elenco.`;
  });
}
const markdownEngine = new MarkdownIt({ html: false, linkify: true, breaks: false }).use(underlinePlugin).use(fileLinksPlugin, { resolve: resolveTextFileLink });
markdownEngine.renderer.rules.heading_open = (tokens, index) => `<${tokens[index].tag === 'h1' ? 'h2' : tokens[index].tag}>`;
markdownEngine.renderer.rules.heading_close = (tokens, index) => `</${tokens[index].tag === 'h1' ? 'h2' : tokens[index].tag}>`;
const markdownConfig = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title'], th: ['scope'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  transformTags: { a: (_name, attribs) => ({ tagName: 'a', attribs: /^https?:\/\//.test(attribs.href || '') ? { ...attribs, rel: 'noopener noreferrer' } : attribs }) }
};

function markdown(value) {
  try {
    return sanitizeHtml(markdownEngine.render(String(value ?? '')), markdownConfig);
  } catch (error) {
    throw new Error(`Markdown non renderizzabile: ${error.message}`);
  }
}

function loadRecords() {
  const records = new Map();
  const collections = {};
  const settings = {};
  for (const collection of config.content) {
    if (collection.type === 'file') {
      settings[collection.name] = parse(fs.readFileSync(path.join(root, collection.path), 'utf8'));
    } else {
      const entries = collectionFiles(collection).map(file => {
        const data = parse(fs.readFileSync(path.join(root, file), 'utf8'));
        const record = { ...data, _file: file, _url: publicUrl(collection.name, path.basename(file)) };
        records.set(file, record);
        return record;
      });
      collections[collection.name] = entries;
    }
  }
  settings.site = parse(fs.readFileSync(path.join(root, 'content/settings/site.yaml'), 'utf8'));
  return { records, collections, settings };
}

const published = list => (list || []).filter(isPublished);
const newest = list => [...published(list)].sort((a, b) => (b.date || b.start || '').localeCompare(a.date || a.start || '') || a.title.localeCompare(b.title, 'it'));

function recordLink(ref, context) {
  const record = context.records.get(ref);
  return record && (record.status === undefined || isPublished(record)) ? record : null;
}
function documentCard(record) {
  const file = safeUrl(record.file);
  return `<li class="document-item"><div><span class="item-kind">${escapeHtml(record.kind || 'Documento')}</span><h3>${escapeHtml(record.title)}</h3></div>${file ? `<a class="text-link" href="${attr(file)}" download>Scarica il documento <span aria-hidden="true">↗</span></a>` : ''}</li>`;
}
export function documentArchiveView(documents) {
  const kinds = {bando:'Bando',classifica:'Classifica',statuto:'Statuto',verbale:'Verbale',delibera:'Delibera',safeguarding:'Safeguarding',altro:'Documento',documento:'Documento'};
  const rows = documents.map(item => {
    const kind = kinds[item.kind] || 'Documento';
    const source = item.sources[0];
    return `<li class="document-item" data-document-search="${attr([item.title,item.filename,kind,...item.sources.map(source=>source.title)].join(' '))}"><div class="document-info"><span class="item-kind">${escapeHtml(kind)} · ${escapeHtml(item.extension)}</span><h2>${escapeHtml(item.title)}</h2><p class="document-filename">${escapeHtml(item.filename)}</p>${source ? `<p class="document-source">Da <a href="${attr(source.url)}">${escapeHtml(source.title)}</a></p>` : ''}</div><div class="document-actions"><a class="text-link" href="${attr(item.file)}" download>Scarica il documento</a></div></li>`;
  }).join('');
  return `<div class="document-archive" data-document-archive><form class="search-box document-filter" data-document-filter hidden role="search"><label for="document-query">Cerca nei documenti</label><div class="document-filter-controls"><input id="document-query" data-document-query type="search" placeholder="Titolo, nome del file o tipo"><button type="submit">Cerca</button></div></form><p class="document-count" data-document-count aria-live="polite">${documents.length} ${documents.length === 1 ? 'documento' : 'documenti'}</p><ul class="document-list">${rows}</ul><p data-document-empty${documents.length ? ' hidden' : ''}>Nessun documento trovato.</p></div>`;
}
// Keep existing collection references; new attachments upload straight to media.
// Missing or archived references disappear without cascading deletions to other content.
export function contentDocuments(record, context) {
  const previous = record.hide_previous_documents ? [] : (record.documents || []).map(ref => recordLink(ref, context)).filter(Boolean);
  const direct = (record.attachments || record.files || []).filter(item => item.title && safeUrl(item.file));
  const items = [...previous, ...direct];
  return items.length ? `<ul class="document-list">${items.map(documentCard).join('')}</ul>` : '';
}
export function fileItem(item) {
  const file = safeUrl(item.file);
  const kind = path.extname(file).slice(1).toUpperCase() || 'File';
  return `<li class="document-item${item.highlight ? ' is-highlighted' : ''}"><div><span class="item-kind">${escapeHtml(kind)}</span><h3><a href="${attr(file)}">${escapeHtml(item.label)}</a></h3>${item.note ? `<p class="document-note">${escapeHtml(item.note)}</p>` : ''}</div><a class="text-link" href="${attr(file)}" download>Scarica <span aria-hidden="true">↗</span></a></li>`;
}
function pdfViewer(record) {
  const file = safeUrl(record.file);
  if (!file || !/\.pdf$/i.test(file)) return '';
  return `<section class="pdf-section"><h2>${escapeHtml(record.title || 'Documento PDF')}</h2><div class="pdf-viewer" data-pdf-file="${attr(file)}" data-pdf-pages="${attr(record.pages || '')}"><p class="pdf-status" role="status">Caricamento delle pagine PDF…</p><div class="pdf-pages"></div></div><p><a class="text-link" href="${attr(file)}" download>Scarica il PDF</a></p></section>`;
}
export function contentPdfs(record, context) {
  return (record.inline_pdfs || []).map(item => {
    const document = !item.file && item.document ? recordLink(item.document, context) : null;
    return pdfViewer({ title: item.title || document?.title, file: item.file || document?.file, pages: item.pages });
  }).join('');
}
function newsCard(record, context) {
  return `<article class="entry-card">${image(record.cover?.image, record.cover?.alt || '', 'entry-card-image')}<div class="entry-card-body"><time datetime="${attr(record.date || '')}">${dateIt(record.date, context.settings.site.timezone)}</time><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${record.excerpt ? `<p>${escapeHtml(record.excerpt)}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Leggi la notizia <span aria-hidden="true">↗</span></a></div></article>`;
}
function courseFacts(record) {
  if (!record.when && !record.where) return '';
  return `<dl class="course-facts">${record.when ? `<div><dt>Quando</dt><dd>${escapeHtml(record.when)}</dd></div>` : ''}${record.where ? `<div><dt>Dove</dt><dd>${escapeHtml(record.where)}</dd></div>` : ''}</dl>`;
}
export function courseCard(record) {
  return `<article class="course-card">${record.image ? `<a class="course-card-image-link" href="${attr(record._url)}">${image(record.image, record.image_alt || record.title, 'course-card-image')}</a>` : '<div class="course-card-image course-card-image-fallback" aria-hidden="true">♞</div>'}<div class="course-card-body"><h2><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h2>${record.excerpt ? `<p class="course-excerpt">${escapeHtml(record.excerpt)}</p>` : ''}${courseFacts(record)}<a class="text-link" href="${attr(record._url)}">Scopri il corso <span aria-hidden="true">↗</span></a></div></article>`;
}
export function courseAttachments(record) {
  if (!record.attachments?.length) return '';
  return `<section class="course-attachments"><h2>Allegati</h2><ul class="document-list">${record.attachments.map(item => `<li class="document-item"><div><h3>${escapeHtml(item.title)}</h3></div><a class="text-link" href="${attr(item.file)}" download>Scarica il file <span aria-hidden="true">↗</span></a></li>`).join('')}</ul></section>`;
}
function tournamentCard(record, context) {
  const date = record.date_label || dateIt(record.start, context.settings.site.timezone);
  return `<article class="entry-card"><div class="entry-card-body"><span class="item-kind">${escapeHtml(record.category || 'Torneo')}</span><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${date ? `<p>${escapeHtml(date)}</p>` : ''}${record.location ? `<p>${escapeHtml(record.location)}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Dettagli torneo <span aria-hidden="true">↗</span></a></div></article>`;
}
function gameCard(record, context) {
  return `<article class="entry-card game-entry-card">${gameCover(record)}<div class="entry-card-body"><span class="item-kind">${dateIt(record.date, context.settings.site.timezone) || 'Partita'}</span><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${record.white || record.black ? `<p>${escapeHtml(record.white || '?')} – ${escapeHtml(record.black || '?')}${record.result ? ` · ${escapeHtml(record.result)}` : ''}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Guarda la partita <span aria-hidden="true">↗</span></a></div></article>`;
}

function gameCover(record) {
  const game = gameData(record).games[0];
  const board = new Chess(game.positions.at(-1)).board();
  const black = record.orientation === 'black';
  let squares = '';
  let pieces = '';
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const sourceRow = black ? 7 - row : row;
      const sourceColumn = black ? 7 - column : column;
      const square = `${String.fromCharCode(97 + sourceColumn)}${8 - sourceRow}`;
      const x = column * 40;
      const y = row * 40;
      squares += `<rect x="${x}" y="${y}" width="40" height="40" class="${(row + column) % 2 ? 'game-cover-dark' : 'game-cover-light'}"/>`;
      if (game.lastMove?.from === square || game.lastMove?.to === square) {
        squares += `<rect x="${x}" y="${y}" width="40" height="40" class="game-cover-last-move"/>`;
      }
      const piece = board[sourceRow][sourceColumn];
      if (piece) pieces += `<use href="/assets/cm-chessboard/pieces/standard.svg#${piece.color}${piece.type}" x="${x}" y="${y}"/>`;
    }
  }
  return `<a class="game-cover-link" href="${attr(record._url)}" aria-label="Apri ${attr(record.title)}: posizione finale della partita"><svg class="game-cover-board" viewBox="0 0 320 320" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${squares}${pieces}</svg></a>`;
}

function homeActivityLinks(context) {
  const activity = context.settings.navigation.menu?.find(item => item.url === '/attivita/');
  if (!activity?.children?.length) return '';
  return `<aside class="home-intro-aside"><p class="home-intro-aside-title">${escapeHtml(activity.label)}</p><ul>${activity.children.map(item => `<li>${link(item)}</li>`).join('')}</ul></aside>`;
}

function infoCard(item) {
  return `<article class="info-card">${image(item.image, item.alt || '', 'info-card-image')}<h3>${escapeHtml(item.title)}</h3><div class="prose">${markdown(item.body)}</div>${link(item.link, 'text-link')}</article>`;
}

function tournamentCategoryCard(item) {
  const url = safeUrl(item.url);
  if (!url) return '';
  return `<a class="tournament-category-card" href="${attr(url)}">${image(item.image, '', 'tournament-category-image')}<span class="tournament-category-title">${escapeHtml(item.title)}</span></a>`;
}

function homeNews(block, context, sectionClass, title) {
  const featured = limit(newest(context.collections.news), block.limit || 2);
  return `<section class="${sectionClass}">${title}<div class="home-news-featured">${featured.map(item => newsCard(item, context)).join('')}</div>${link(block.link, 'button section-cta')}</section>`;
}

function historySection(block) {
  const chapters = block.chapters || [];
  const slides = chapters.map((chapter, index) => `<article class="history-slide" data-history-slide="${index}"${index ? ' hidden' : ''}><div class="history-media">${image(chapter.image, chapter.alt || '')}</div><div class="history-copy"><p class="history-count">${String(index + 1).padStart(2, '0')} / ${String(chapters.length).padStart(2, '0')}</p><h3>${escapeHtml(chapter.title)}</h3><div class="prose">${markdown(chapter.body)}</div></div></article>`).join('');
  const dots = chapters.map((chapter, index) => `<button type="button" data-history-go="${index}" aria-label="Mostra capitolo ${index + 1}: ${attr(chapter.title)}"${index === 0 ? ' aria-current="true"' : ''}></button>`).join('');
  return `<section class="content-section block-history" data-history><div class="container">${heading(block.heading)}<div class="history-stage">${slides}</div><div class="history-navigation"><button type="button" data-history-step="-1" aria-label="Capitolo precedente">←</button><div class="history-dots" role="group" aria-label="Capitoli della storia">${dots}</div><button type="button" data-history-step="1" aria-label="Capitolo successivo">→</button></div></div></section>`;
}

function cardsSection(sectionClass, cards, extraClass = '') {
  if (!cards) throw new Error('Schede condivise non disponibili');
  const shared = extraClass.includes('shared-tournament-cards');
  return `<section class="${sectionClass}${extraClass}">${heading(cards.heading)}<div class="card-grid">${(cards.items || []).map(shared ? tournamentCategoryCard : infoCard).join('')}</div></section>`;
}

function renderBlock(block, context, options = {}) {
  const title = heading(block.heading);
  const sectionClass = `content-section container block-${block.type.replace(/_/g, '-')}`;
  switch (block.type) {
    case 'text': return `<section class="${sectionClass}">${title}<div class="prose">${markdown(block.body)}</div>${link(block.link, 'button section-cta')}</section>`;
    case 'history': return historySection(block);
    case 'image_text': return `<section class="${sectionClass} split"><div class="split-media">${imageCarousel(block.rotating_images) || image(block.image, block.alt)}</div><div>${title}<div class="prose">${markdown(block.body)}</div>${link(block.link, 'button')}</div>${options.homeLead ? homeActivityLinks(context) : ''}</section>`;
    case 'gallery': return `<section class="${sectionClass}">${title}<div class="gallery">${(options.pageUrl === '/galleria/' ? galleryPhotos(context) : block.images || []).map(galleryFigure).join('')}</div>${link(block.link, 'button section-cta')}</section>`;
    case 'recent_gallery': return `<section class="${sectionClass}">${title}<div class="gallery">${galleryPhotos(context).slice(0, block.limit || 6).map(item => galleryFigure(item, true)).join('')}</div>${link(block.link, 'button section-cta')}</section>`;
    case 'map': {
      const club = context.settings.club;
      const administrative = block.map_location === 'administrative';
      const embedded = safeUrl(administrative ? club.administrative_map_embed_url : club.map_embed_url);
      const directions = safeUrl(administrative ? club.administrative_map_url : club.map_url);
      return embedded ? `<section class="${sectionClass}">${title}${mapEmbed(embedded, block.heading ? `Mappa: ${block.heading}` : 'Mappa del circolo')}<div class="map-actions">${link(block.link, 'button')}${directions ? `<a class="text-link map-directions" href="${attr(directions)}" rel="noopener noreferrer">Apri in Google Maps <span aria-hidden="true">↗</span></a>` : ''}</div></section>` : '';
    }
    case 'documents': {
      return `<section class="${sectionClass}">${title}${contentDocuments(block, context)}</section>`;
    }
    case 'file_list': {
      const files = (block.files || []).filter(item => item.label && safeUrl(item.file));
      return `<section class="${sectionClass}">${title}${block.body ? `<div class="prose">${markdown(block.body)}</div>` : ''}<ul class="document-list">${files.map(fileItem).join('')}</ul></section>`;
    }
    case 'cards': return cardsSection(sectionClass, block);
    case 'tournament_categories': return cardsSection(sectionClass, context.settings.tournament_categories, ' shared-tournament-cards');
    case 'people': return `<section class="${sectionClass}">${title}<div class="people-grid">${(block.people || []).map(person => `<article class="person">${image(person.image, person.alt || '', 'person-image')}<div><h3>${escapeHtml(person.name)}</h3>${person.role ? `<p class="person-role">${escapeHtml(person.role)}</p>` : ''}<div class="prose">${markdown(person.bio)}</div></div></article>`).join('')}</div></section>`;
    case 'notice': return `<section class="${sectionClass}"><div class="notice">${title}<div class="prose">${markdown(block.body)}</div>${link(block.link, 'button')}</div></section>`;
    case 'news_list': return options.home ? homeNews(block, context, sectionClass, title) : `<section class="${sectionClass}">${title}<div class="card-grid">${limit(newest(context.collections.news), block.limit || 6).map(item => newsCard(item, context)).join('')}</div></section>`;
    case 'tournament_list': return `<section class="${sectionClass}">${title}<div class="card-grid">${limit(newest(context.collections.tournaments).filter(item => !block.category || block.category === 'all' || item.category === block.category), block.limit || 6).map(item => tournamentCard(item, context)).join('')}</div></section>`;
    case 'games_list': return `<section class="${sectionClass}">${title}<div class="card-grid">${limit(newest(context.collections.games), block.limit || 6).map(item => gameCard(item, context)).join('')}</div>${options.home ? '<a class="button section-cta" href="/partite/">Vedi tutte le partite</a>' : ''}</section>`;
    case 'game': {
      const record = recordLink(block.game, context);
      return record ? `<section class="${sectionClass}">${title}${gameViewer(record)}</section>` : '';
    }
    case 'contact': return `<section class="${sectionClass}">${title}${contactDetails(context.settings.club, block.show_map_link, block.map_location, block.hours_intro)}</section>`;
    case 'table': return `<section class="${sectionClass}">${title}<div class="table-scroll"><table><thead><tr>${(block.columns || []).map(cell => `<th scope="col">${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${(block.rows || []).map(row => `<tr>${(row.cells || []).map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
    case 'video': {
      const src = safeUrl(block.file || block.url);
      const external = src && !block.file;
      return `<section class="${sectionClass}">${title}<figure class="video">${src ? external ? videoEmbed(src, block.caption) : `<video controls preload="metadata" src="${attr(src)}"></video>` : ''}${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure></section>`;
    }
    default: throw new Error(`Blocco non renderizzato: ${block.type}`);
  }
}

function contactDetails(club, showMap, mapLocation = 'operational', hoursIntro = '') {
  const administrative = mapLocation === 'administrative';
  const embedded = showMap && safeUrl(administrative ? club.administrative_map_embed_url : club.map_embed_url);
  const directions = showMap && safeUrl(administrative ? club.administrative_map_url : club.map_url);
  const map = embedded ? mapEmbed(embedded, `Mappa della sede ${administrative ? 'amministrativa' : 'operativa'}`) : '';
  const mapLink = directions ? `<a class="text-link map-directions" href="${attr(directions)}" rel="noopener noreferrer">Indicazioni <span aria-hidden="true">↗</span></a>` : '';
  const address = (kind, label, value) => value ? `<h4>${label}</h4><p>${escapeHtml(value)}</p>${(administrative ? kind === 'administrative' : kind === 'operational') ? map + mapLink : ''}` : '';
  const operationalAddress = address('operational', 'Sede operativa', club.operational_address);
  const administrativeAddress = address('administrative', 'Sede amministrativa', club.administrative_address);
  const location = `<section class="contact-location"><h3>Sede</h3>${administrative ? operationalAddress + administrativeAddress : administrativeAddress + operationalAddress}</section>`;
  const contacts = `<section class="contact-person"><h3>Contatti</h3>${club.email ? `<p><a href="mailto:${attr(club.email)}">${escapeHtml(club.email)}</a></p>` : ''}${club.phone ? `<p><a href="tel:${attr(club.phone.replace(/[^+\d]/g, ''))}">${escapeHtml(club.phone)}</a></p>` : ''}${club.social?.length ? `<ul>${club.social.map(item => `<li>${link(item)}</li>`).join('')}</ul>` : ''}</section>`;
  const hours = club.hours?.length ? `<section class="contact-hours"><h3>Orari</h3><dl>${club.hours.map(item => `<div><dt>${escapeHtml(item.day)}</dt><dd>${escapeHtml(item.hours)}</dd></div>`).join('')}</dl>${hoursIntro ? `<p class="hours-intro">${escapeHtml(hoursIntro)}</p>` : ''}${club.hours_notice ? `<div class="prose">${markdown(club.hours_notice)}</div>` : ''}</section>` : '';
  return `<div class="contact-grid"><div class="contact-stack">${location}${contacts}</div>${hours}</div>`;
}
function videoEmbed(url, caption) {
  if (!url) return '';
  let embedded = '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      const id = parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})$/)?.[1];
      if (/^[A-Za-z0-9_-]{11}$/.test(id || '')) embedded = `https://www.youtube-nocookie.com/embed/${id}`;
    } else if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) embedded = `https://www.youtube-nocookie.com/embed/${id}`;
    } else if (host === 'vimeo.com' || host === 'www.vimeo.com') {
      const id = parsed.pathname.match(/^\/(\d+)\/?$/)?.[1];
      if (id) embedded = `https://player.vimeo.com/video/${id}`;
    }
  } catch { /* A relative link falls back to a normal anchor. */ }
  return embedded ? deferredVideoEmbed(embedded, caption || 'Video del circolo', embedded.includes('youtube') ? 'YouTube' : 'Vimeo')
    : `<a class="video-link" href="${attr(url)}" rel="noopener noreferrer">Guarda il video <span aria-hidden="true">↗</span></a>`;
}

const parsedGameCache = new WeakMap();
function gameData(record) {
  if (parsedGameCache.has(record)) return parsedGameCache.get(record);
  const pgn = record.pgn_text || (record.pgn_file ? fs.readFileSync(path.join(root, 'public', record.pgn_file.replace(/^\//, '')), 'utf8') : '');
  const games = pgn.trim().split(/(?=^\[Event\s+"[^"]*"\]\s*$)/m).filter(Boolean).map(source => {
    const parsed = new Chess();
    try { parsed.loadPgn(source); } catch (error) { throw new Error(`${record._file}: PGN non navigabile: ${error.message}`); }
    const replay = new Chess();
    const positions = [replay.fen()];
    const history = parsed.history({ verbose: true });
    const moves = history.map(move => { replay.move(move.san); positions.push(replay.fen()); return move.san; });
    const last = history.at(-1);
    return { positions, moves, comments: parsed.getComments?.() || [], label: parsed.header().Event || record.title, lastMove: last ? { from: last.from, to: last.to } : null };
  });
  if (!games.length) throw new Error(`${record._file}: PGN vuoto`);
  const data = { pgn, games };
  parsedGameCache.set(record, data);
  return data;
}

function gameViewer(record) {
  const { pgn, games } = gameData(record);
  const id = `game-${record._file?.replace(/[^a-z0-9]/gi, '-') || 'embedded'}`;
  const data = Buffer.from(JSON.stringify(games)).toString('base64');
  return `<div class="game-viewer" data-games="${data}" data-orientation="${attr(record.orientation || 'white')}" id="${attr(id)}"><div class="game-toolbar">${games.length > 1 ? `<label class="game-selector-label">Partita <select class="game-selector">${games.map((game, index) => `<option value="${index}">${escapeHtml(game.label || `Partita ${index + 1}`)}</option>`).join('')}</select></label>` : '<span></span>'}<button class="game-fullscreen" type="button" aria-label="Apri la partita a schermo intero" aria-pressed="false">Schermo intero</button></div><div class="game-layout"><div class="game-board"></div><div class="game-sidebar"><div class="game-controls"><button type="button" data-step="first" aria-label="Posizione iniziale">${gameIcons.first}</button><button type="button" data-step="back" aria-label="Mossa precedente">${gameIcons.back}</button><span class="game-move" aria-live="polite">Posizione iniziale</span><button type="button" data-step="next" aria-label="Mossa successiva">${gameIcons.next}</button><button type="button" data-step="last" aria-label="Ultima mossa">${gameIcons.last}</button><button type="button" data-step="flip" aria-label="Ruota scacchiera">${gameIcons.flip}<span>Ruota</span></button></div><p class="game-comment" aria-live="polite"></p><div class="game-notation" aria-label="Mosse della partita"></div><details><summary>PGN completo</summary><pre>${escapeHtml(pgn)}</pre></details></div></div></div>`;
}

function navItems(items, depth = 0) {
  return (items || []).map(item => {
    const children = depth < 2 && item.children?.length;
    return `<li${children ? ' class="has-submenu"' : ''}>${link(item)}${children ? `<button class="submenu-toggle" type="button" aria-label="Apri sottomenu ${attr(item.label)}" aria-expanded="false"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" /></svg></button><ul>${navItems(item.children, depth + 1)}</ul>` : ''}</li>`;
  }).join('');
}
const searchIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 5 5" /></svg>';
const gameIcons = {
  first: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14M19 5l-8 7 8 7" /></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-8 7 8 7" /></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 8 7-8 7" /></svg>',
  last: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5v14M5 5l8 7-8 7" /></svg>',
  flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 7l2 5M4 12l2 5a7 7 0 0 0 12.5-2" /></svg>'
};
function layout({ title, body, url, record = {}, context, type = 'page', date = '' }) {
  const { site, navigation, appearance, club } = context.settings;
  const base = safeUrl(site.url)?.replace(/\/$/, '') || canonicalBase;
  const canonical = `${base}${url}`;
  const seoTitle = title;
  const pageTitle = seoTitle === site.name ? seoTitle : `${seoTitle} | ${site.name || club.name || 'Circolo Scacchistico Rodigino'}`;
  const description = plain(record.excerpt || (url === '/' ? site.description : '')).slice(0, 300);
  const firstImage = value => {
    if (!value || typeof value !== 'object') return '';
    if (typeof value.image === 'string' && safeUrl(value.image)) return value.image;
    for (const child of Object.values(value)) {
      const found = firstImage(child);
      if (found) return found;
    }
    return '';
  };
  const socialImage = record.cover?.image || record.image || firstImage(record.sections || record.images || []);
  const absoluteImage = socialImage ? (socialImage.startsWith('/') ? `${base}${socialImage}` : socialImage) : '';
  const colors = `--brand:${attr(appearance.primary_color || '#111111')};--accent:${attr(appearance.accent_color || '#ff7c0a')}`;
  const logo = club.image ? image(club.image, club.name || site.name || '', 'brand-logo', ' loading="eager"') : `<span class="brand-mark" aria-hidden="true">♜</span>`;
  const schema = structuredData({ site, club, url, title: seoTitle, description, type, date, image: absoluteImage });
  if (url !== '/') schema['@graph'].push({ '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: settingsName(context), item: `${base}/` }, { '@type': 'ListItem', position: 2, name: title, item: canonical }] });
  const schemaJson = JSON.stringify(schema).replace(/</g, '\\u003c');
  const pageClass = url === '/' ? 'page-home' : url === '/blog/' || url === '/notizie/' ? 'page-news-index' : type === 'article' ? 'page-news-article' : url === '/chi-siamo/' ? 'page-inner page-editorial' : /^\/consiglio(?:-direttivo(?:-[^/]+)?)?\/$/.test(url) ? 'page-inner page-editorial page-council' : url.startsWith('/partite/') ? 'page-inner page-game' : 'page-inner';
  const contactItem = (navigation.menu || []).find(item => item.url === '/contattaci/');
  const primaryMenu = (navigation.menu || []).filter(item => item !== contactItem);
  const designContract = '<!-- THESIS: The chess club opens with a monumental orange welcome and continues as calm editorial reading. OWN-WORLD: Flat orange field, anthracite controls, offwhite canvas, DM Sans, fine rules and club imagery. STORY: Find the club, its activities and hours, then make contact. FIRST VIEWPORT: Small mark and compact navigation over a large centered statement, with the contact action below. FORM: User-approved composition A, seed 69ec3f9a. FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance. -->';
  return `<!doctype html>
<html lang="${attr(site.language || 'it')}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(pageTitle)}</title>${description ? `<meta name="description" content="${attr(description)}">` : ''}
<link rel="canonical" href="${attr(canonical)}"><meta name="robots" content="${record.seo?.noindex ? 'noindex,follow' : 'index,follow'}">
<meta property="og:type" content="${type === 'article' ? 'article' : 'website'}"><meta property="og:title" content="${attr(seoTitle)}">${description ? `<meta property="og:description" content="${attr(description)}">` : ''}<meta property="og:url" content="${attr(canonical)}">
${absoluteImage ? `<meta property="og:image" content="${attr(absoluteImage)}">` : ''}
<meta name="twitter:card" content="${absoluteImage ? 'summary_large_image' : 'summary'}">
${date ? `<meta property="article:published_time" content="${attr(date)}">` : ''}
${appearance.favicon ? `<link rel="icon" href="${attr(appearance.favicon)}">` : ''}
<link rel="preload" href="/assets/fonts/dm-sans-variable.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=${styleVersion}"><link rel="stylesheet" href="/assets/cm-chessboard/chessboard.css">
<script src="/assets/site.js" defer></script><script src="/assets/pgn.js" type="module"></script><script src="/assets/pdf-viewer.js" type="module"></script>${url === '/documenti/' || url === '/file-caricati/' ? '<script src="/assets/documents.js" type="module"></script>' : ''}
<script type="application/ld+json">${schemaJson}</script><style>:root{${colors}}</style>
</head>
<body class="site-page ${pageClass}">${designContract}
<a class="skip-link" href="#main">Vai al contenuto</a>
<header class="site-header"><div class="container header-row">
<a class="brand" href="/" aria-label="${attr(site.name || club.name || 'Circolo Scacchistico Rodigino')}">${logo}</a>
<button class="menu-toggle" type="button" aria-controls="site-nav" aria-expanded="false"><span>Menu</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18" /></svg></button>
<nav id="site-nav" aria-label="Navigazione principale"><ul>${navItems(primaryMenu)}<li class="nav-search"><a class="search-link" href="/cerca/" aria-label="Cerca nel sito">${searchIcon}</a></li>${contactItem ? `<li class="nav-contact">${link(contactItem, 'nav-cta')}</li>` : ''}</ul></nav>
</div></header>
<main id="main">${body}</main>
<footer class="site-footer"><div class="container footer-grid">
<div><p class="footer-name">${escapeHtml(site.name || club.name || 'Circolo Scacchistico Rodigino')}</p>${navigation.footer ? `<div class="prose">${markdown(navigation.footer)}</div>` : ''}</div>
<nav aria-label="Collegamenti nel piè di pagina"><ul>${navItems(navigation.footer_links)}</ul></nav>
<div>${club.administrative_address ? `<p>Sede amministrativa: ${escapeHtml(club.administrative_address)}</p>` : ''}${club.operational_address ? `<p>Sede operativa: ${escapeHtml(club.operational_address)}</p>` : ''}${club.email ? `<p><a href="mailto:${attr(club.email)}">${escapeHtml(club.email)}</a></p>` : ''}</div>
</div></footer></body></html>`;
}
// Pagina di sola consultazione per chi usa il CMS: apre ogni file caricato dal suo indirizzo pubblico.
export function uploadedFilesView(groups) {
  const total = groups.reduce((sum, group) => sum + group.files.length, 0);
  const sections = groups.map(group => {
    const rows = group.files.map(file => `<li class="document-item" data-document-search="${attr([file.name, file.folder, file.extension, group.label].join(' '))}"><div class="document-info"><span class="item-kind">${escapeHtml(file.extension.toUpperCase())} · ${escapeHtml(formatSize(file.size))}</span><h3>${escapeHtml(file.name)}</h3>${file.folder ? `<p class="document-filename">Cartella: ${escapeHtml(file.folder)}</p>` : ''}</div><div class="document-actions"><a class="text-link" href="${attr(file.url)}" target="_blank" rel="noopener">Apri il file</a></div></li>`).join('');
    return `<section><h2>${escapeHtml(group.label)} (${group.files.length})</h2><ul class="document-list">${rows}</ul></section>`;
  }).join('');
  return `<div class="document-archive" data-document-archive><p class="article-lead">Questa pagina serve a chi gestisce il sito. Mostra i file caricati nel CMS e li apre in una nuova scheda. Un file nuovo compare qui solo dopo che il sito è stato pubblicato (di solito circa 3 minuti dopo il salvataggio).</p><form class="search-box document-filter" data-document-filter hidden role="search"><label for="document-query">Cerca tra i file</label><div class="document-filter-controls"><input id="document-query" data-document-query type="search" placeholder="Nome del file, cartella o tipo"><button type="submit">Cerca</button></div></form><p class="document-count" data-document-count data-singular="file" data-plural="file" aria-live="polite">${total} file</p>${sections}<p data-document-empty${total ? ' hidden' : ''}>Nessun file trovato.</p></div>`;
}
function settingsName(context) { return context.settings.site.name || context.settings.club.name || 'Home'; }
function pageHeader(title, label = '') { return `<div class="page-intro"><div class="container">${label ? `<p class="eyebrow">${escapeHtml(label)}</p>` : ''}<h1>${escapeHtml(title)}</h1></div></div>`; }
function writePage(url, html) {
  const target = path.join(dist, url.replace(/^\//, ''), 'index.html');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, 'utf8');
}
function copyPublic() {
  const source = path.join(root, 'public');
  if (fs.existsSync(source)) fs.cpSync(source, dist, { recursive: true });
}
function prepareDist() {
  if (fs.existsSync(dist)) {
    const entries = fs.readdirSync(dist);
    if (!fs.existsSync(path.join(dist, outputMarker)) && entries.length) throw new Error('dist esiste ma non è una precedente build gestita: spostarla manualmente prima della build');
    if (entries.length) {
      const archive = path.join(root, '.dist-archive', `build-${new Date().toISOString().replace(/[:.]/g, '-')}`);
      fs.mkdirSync(path.dirname(archive), { recursive: true });
      fs.renameSync(dist, archive);
      pruneArchive(path.dirname(archive));
    }
  }
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, outputMarker), 'Generato da scripts/build-site.mjs\n');
}

export function buildSite() {
  checkContent();
  const context = loadRecords();
  const { settings, collections } = context;
  // File spostati o rinominati dal CMS: i link si aggiornano da soli e il build lo segnala.
  const mediaIndex = indexMedia(root);
  fileLinkMedia = [...mediaIndex.byUrl.values()].filter(url => !/\/\./.test(url));
  fileLinkProblems.clear();
  const moved = [];
  const unsure = new Map();
  for (const target of [...context.records.values(), settings]) healMediaPaths(target, mediaIndex, { onFix: (from, to, via) => moved.push([from, to, via]), onAmbiguous: (link, candidates) => unsure.set(link, candidates) });
  for (const [from, to, via] of new Map(moved.map(item => [item[0] + ' ' + item[1], item])).values()) console.warn(`Avviso (non blocca la pubblicazione): il file è stato spostato, il link si aggiorna da solo (${via === 'cronologia' ? 'trovato nella cronologia git' : 'stesso nome, un solo file'}): ${from} → ${to}. Per sistemarlo nel CMS, riapri e salva la scheda che lo usa.`);
  for (const [link, candidates] of unsure) console.warn(`Avviso (non blocca la pubblicazione): il link ${link} punta a un file che non c'è e potrebbe essere uno di questi: ${candidates.join(', ')}. Non scelgo io: apri nel CMS la scheda che lo usa e scegli il file giusto.`);
  const documentArchive = collectDocumentArchive({...context,documentExtensions:config.media.find(media=>media.name==='documents').extensions});
  if (!isPublished(settings.home)) throw new Error('La home è ancora bozza: pubblicarla nel CMS dopo la migrazione, prima del deploy');
  if (settings.site.url && settings.site.url.replace(/\/$/, '') !== canonicalBase) throw new Error(`Dominio canonico non atteso: ${settings.site.url}`);
  prepareDist();
  copyPublic();
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  for (const asset of ['site.css', 'site.js', 'pgn.js', 'pdf-viewer.js', 'documents.js']) fs.copyFileSync(path.join(root, 'src', asset), path.join(dist, 'assets', asset));
  const pdfPackage = path.join(root, 'node_modules', 'pdfjs-dist', 'build');
  fs.mkdirSync(path.join(dist, 'assets', 'pdfjs'));
  for (const asset of ['pdf.mjs', 'pdf.worker.mjs']) fs.copyFileSync(path.join(pdfPackage, asset), path.join(dist, 'assets', 'pdfjs', asset));
  fs.copyFileSync(path.join(root, 'node_modules', 'pdfjs-dist', 'LICENSE'), path.join(dist, 'assets', 'pdfjs', 'LICENSE'));
  const chessboardPackage = path.join(root, 'node_modules', 'cm-chessboard');
  const chessboardAssets = path.join(dist, 'assets', 'cm-chessboard');
  fs.cpSync(path.join(chessboardPackage, 'src'), chessboardAssets, { recursive: true });
  fs.copyFileSync(path.join(chessboardPackage, 'assets', 'chessboard.css'), path.join(chessboardAssets, 'chessboard.css'));
  fs.mkdirSync(path.join(chessboardAssets, 'pieces'));
  fs.copyFileSync(path.join(chessboardPackage, 'assets', 'pieces', 'standard.svg'), path.join(chessboardAssets, 'pieces', 'standard.svg'));
  fs.copyFileSync(path.join(chessboardPackage, 'LICENSE'), path.join(chessboardAssets, 'LICENSE'));
  const pages = [];
  const add = (url, title, html, record = {}, date = '') => {
    writePage(url, html);
    flushLinkProblems(url, title);
    pages.push({ url, title, date, noindex: Boolean(record.seo?.noindex) });
  };
  const home = settings.home;
  const courses = published(collections.courses);
  const heroButtons = `${link(home.hero_primary_link, 'button button-dark')}${link(home.hero_visit_link, 'button button-outline')}`;
  const heroActions = heroButtons ? `<div class="hero-actions">${heroButtons}</div>` : '';
  const clubName = settings.site.name || settings.club.name || 'Circolo Scacchistico Rodigino';
  const homeSections = (home.sections || []).filter(block => courses.length || !(block.type === 'text' && block.link?.url === '/corsi/'));
  add('/', home.title, layout({ title: home.title, url: '/', record: home, context, body: `<section class="home-intro"><div class="container hero-inner"><p class="hero-side-name">${escapeHtml(clubName)}</p><h1>${escapeHtml(home.title)}</h1>${heroActions}</div></section>${homeSections.map((block, index) => renderBlock(block, context, { home: true, homeLead: index === 0 && block.type === 'image_text' })).join('')}` }), home);
  for (const page of published(collections.pages)) {
    const body = `${pageHeader(page.title)}${(page.sections || []).map(block => renderBlock(block, context, { pageUrl: page._url })).join('')}`;
    add(page._url, page.title, layout({ title: page.title, url: page._url, record: page, context, body }), page);
  }
  const coursesBody = `${pageHeader('Corsi')}${courses.length ? `<section class="content-section container"><div class="course-grid">${courses.map(courseCard).join('')}</div></section>` : '<section class="content-section container courses-coming-soon"><h2>Non ci sono ancora corsi pubblicati</h2><p>Stiamo preparando le informazioni sui prossimi corsi. Torna a trovarci presto.</p></section>'}`;
  add('/corsi/', 'Corsi', layout({ title: 'Corsi', url: '/corsi/', context, body: coursesBody }));
  for (const course of courses) {
    const body = `<article class="container article article-course"><a class="course-back-link" href="/corsi/">← Tutti i corsi</a><header class="article-header"><h1>${escapeHtml(course.title)}</h1>${course.excerpt ? `<p class="article-lead">${escapeHtml(course.excerpt)}</p>` : ''}</header>${image(course.image, course.image_alt || '', 'article-cover')}${courseFacts(course)}<div class="prose">${markdown(course.body)}</div>${courseAttachments(course)}${contentPdfs(course, context)}</article>`;
    add(course._url, course.title, layout({ title: course.title, url: course._url, record: course, context, body }), course);
  }
  for (const item of published(collections.news)) {
    const body = `<article class="container article article-news"><header class="article-header"><time class="article-date" datetime="${attr(item.date)}">${dateIt(item.date, settings.site.timezone)}</time><h1>${escapeHtml(item.title)}</h1></header>${image(item.cover?.image, item.cover?.alt || '', 'article-cover')}${item.excerpt ? `<p class="article-lead">${escapeHtml(item.excerpt)}</p>` : ''}<div class="prose">${markdown(item.body)}</div>${item.images?.length ? `<div class="gallery">${item.images.map(galleryFigure).join('')}</div>` : ''}${contentDocuments(item, context) ? `<h2>Documenti</h2>${contentDocuments(item, context)}` : ''}${contentPdfs(item, context)}${item.games?.length ? `<h2>Partite</h2><div class="card-grid">${item.games.map(ref => recordLink(ref, context)).filter(Boolean).map(game => gameCard(game, context)).join('')}</div>` : ''}</article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body, type: 'article', date: item.date }), item, item.date);
  }
  for (const item of published(collections.tournaments)) {
    const documents = contentDocuments(item, context);
    const body = `${pageHeader(item.title, 'Tornei')}<article class="container article">${image(item.cover?.image, item.cover?.alt || '', 'article-cover')}<dl class="fact-list">${item.date_label || item.start ? `<div><dt>Quando</dt><dd>${escapeHtml(item.date_label || dateIt(item.start, settings.site.timezone))}</dd></div>` : ''}${item.location ? `<div><dt>Dove</dt><dd>${escapeHtml(item.location)}</dd></div>` : ''}</dl><div class="prose">${markdown(item.body)}</div>${documents ? `<h2>Documenti</h2>${documents}` : ''}${contentPdfs(item, context)}${item.links?.length ? `<h2>Collegamenti</h2><ul class="link-list">${item.links.map(value => `<li>${link(value, 'text-link')}</li>`).join('')}</ul>` : ''}</article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body }), item, item.start);
  }
  for (const item of published(collections.games)) {
    const body = `${pageHeader(item.title, 'Partite')}<article class="container article">${gameViewer(item)}${contentPdfs(item, context)}</article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body }), item, item.date);
  }
  for (const item of published(collections.documents)) {
    const body = `${pageHeader(item.title, 'Documenti')}<article class="container article"><ul class="document-list">${documentCard(item)}</ul></article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body }), item, item.date);
  }
  for (const item of collections.categories || []) {
    const slug = path.basename(item._file, '.yaml');
    const url = `/categoria/${slug}/`;
    const related = newest(collections.news).filter(news => news.categories?.includes(item._file));
    const body = `${pageHeader(item.title, 'Categoria')}<section class="content-section container">${item.description ? `<p class="article-lead">${escapeHtml(item.description)}</p>` : ''}<div class="card-grid">${related.map(news => newsCard(news, context)).join('')}</div></section>`;
    add(url, item.title, layout({ title: item.title, url, record: item, context, body }), item);
  }
  const listings = [
    ['/notizie/', 'Notizie', newest(collections.news), newsCard],
    ['/tornei/', 'Tornei', newest(collections.tournaments), tournamentCard],
    ['/partite/', 'Partite', newest(collections.games), gameCard],
    ['/documenti/', 'Documenti', published(collections.documents), documentCard]
  ];
  for (const [url, title, records, card] of listings) {
    if (pages.some(page => page.url === url)) continue;
    const list = url === '/documenti/' ? documentArchiveView(documentArchive) : `<div class="card-grid">${records.map(item => card(item, context)).join('')}</div>`;
    const categories = url === '/tornei/' ? renderBlock({ type: 'tournament_categories' }, context) : '';
    add(url, title, layout({ title, url, context, body: `${pageHeader(title)}${categories}<section class="content-section container${url === '/notizie/' || url === '/partite/' ? ' news-index' : ''}">${list}</section>` }));
  }
  const searchBody = `${pageHeader('Cerca nel sito')}<section class="content-section container" id="site-search"><form class="search-box" role="search"><label class="visually-hidden" for="search-query">Termine da cercare</label><input id="search-query" name="q" type="search" placeholder="Cerca notizie, tornei, partite e pagine" required><button type="submit">Cerca</button></form><div class="search-results" aria-live="polite"></div></section>`;
  add('/cerca/', 'Cerca nel sito', layout({ title: 'Cerca nel sito', url: '/cerca/', record: { seo: { noindex: true } }, context, body: searchBody }), { seo: { noindex: true } });
  const filesBody = `${pageHeader('File caricati', 'Per chi gestisce il sito')}<section class="content-section container">${uploadedFilesView(collectUploadedFiles(root, config.media))}</section>`;
  add('/file-caricati/', 'File caricati', layout({ title: 'File caricati', url: '/file-caricati/', record: { seo: { noindex: true } }, context, body: filesBody }), { seo: { noindex: true } });
  const searchRecords = [
    { url: '/', title: home.title, description: settings.site.description, text: homeSections.map(block => JSON.stringify(block)).join(' ') },
    { url: '/corsi/', title: 'Corsi', description: 'Corsi di scacchi del Circolo Scacchistico Rodigino', text: courses.map(course => `${course.title} ${course.excerpt} ${course.body}`).join(' ') },
    ...courses.map(course => ({ url: course._url, title: course.title, description: course.excerpt || '', text: [course.when, course.where, course.body].filter(Boolean).join(' ') })),
    ...published(collections.pages).map(item => ({ url: item._url, title: item.title, description: item.seo?.description || '', text: JSON.stringify(item.sections || []) })),
    ...['news', 'tournaments', 'games'].flatMap(name => published(collections[name]).map(item => ({ url: item._url, title: item.title, description: item.excerpt || item.seo?.description || '', text: [item.body, item.description, item.location, item.date_label].filter(Boolean).join(' ') }))),
    ...documentArchive.map(item => ({url:item.file,title:item.title,description:`${item.extension} · ${item.filename}`,text:[item.filename,item.kind,...item.sources.map(source=>source.title)].join(' ')}))
  ];
  fs.writeFileSync(path.join(dist, 'search-index.json'), JSON.stringify(searchRecords).replace(/</g, '\\u003c'));
  fs.writeFileSync(path.join(dist, 'page-manifest.json'), JSON.stringify(pages, null, 2) + '\n');
  for (const message of linkProblemMessages(fileLinkProblems, fileLinkMedia)) console.warn(message);
  console.log(`Build completata: ${pages.length} pagine in ${dist}`);
  return pages;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) buildSite();
