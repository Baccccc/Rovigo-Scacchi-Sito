import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { Chess } from 'chess.js';
import { checkContent, config, isPublished, publicUrl, root } from './cms-contract.mjs';
import { structuredData } from './seo.mjs';

const dist = path.join(root, 'dist');
const outputMarker = '.rovigo-generated';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const plain = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const canonicalBase = 'https://rovigoscacchi.it';
const safeUrl = value => {
  const url = String(value ?? '').trim();
  return /^(?:https:\/\/[^\s]+|\/(?!\/)[^\s]*|mailto:[^\s]+|tel:[^\s]+|#[^\s]+)$/i.test(url) ? url : '';
};
const attr = value => escapeHtml(value);
const link = (item, className = '') => {
  if (!item?.label || !safeUrl(item.url)) return '';
  const external = /^https:\/\//.test(item.url);
  return `<a${className ? ` class="${className}"` : ''} href="${attr(item.url)}"${external ? ' rel="noopener noreferrer"' : ''}>${escapeHtml(item.label)}</a>`;
};
const image = (src, alt, className = '', extra = '') => src && safeUrl(src)
  ? `<img src="${attr(src)}" alt="${attr(alt || '')}" loading="${extra.includes('loading=') ? 'eager' : 'lazy'}" decoding="async"${className ? ` class="${className}"` : ''}>`
  : '';
const heading = value => value ? `<h2 class="section-heading">${escapeHtml(value)}</h2>` : '';
const limit = (items, n) => items.slice(0, Number.isFinite(n) ? Math.max(0, n) : 6);
const dateIt = (value, timezone = 'Europe/Rome') => {
  if (!value) return '';
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? escapeHtml(value) : new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: timezone }).format(date);
};
const markdownEngine = new MarkdownIt({ html: false, linkify: true, breaks: false });
markdownEngine.renderer.rules.heading_open = (tokens, index) => `<${tokens[index].tag === 'h1' ? 'h2' : tokens[index].tag}>`;
markdownEngine.renderer.rules.heading_close = (tokens, index) => `</${tokens[index].tag === 'h1' ? 'h2' : tokens[index].tag}>`;
const markdownConfig = {
  allowedTags: ['p', 'br', 'strong', 'em', 's', 'blockquote', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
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
      const entries = fs.readdirSync(path.join(root, collection.path)).filter(name => name.endsWith('.yaml')).sort().map(name => {
        const file = `${collection.path}/${name}`;
        const data = parse(fs.readFileSync(path.join(root, file), 'utf8'));
        const record = { ...data, _file: file, _url: publicUrl(collection.name, name) };
        records.set(file, record);
        return record;
      });
      collections[collection.name] = entries;
    }
  }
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
  return `<li class="document-item"><div><span class="item-kind">${escapeHtml(record.kind || 'Documento')}</span><h3>${escapeHtml(record.title)}</h3>${record.description ? `<div class="prose">${markdown(record.description)}</div>` : ''}</div>${file ? `<a class="text-link" href="${attr(file)}" download>Scarica il documento <span aria-hidden="true">↗</span></a>` : ''}</li>`;
}
function newsCard(record, context) {
  return `<article class="entry-card">${image(record.cover?.image, record.cover?.alt || '', 'entry-card-image')}<div class="entry-card-body"><time datetime="${attr(record.date || '')}">${dateIt(record.date, context.settings.site.timezone)}</time><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${record.excerpt ? `<p>${escapeHtml(record.excerpt)}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Leggi la notizia <span aria-hidden="true">↗</span></a></div></article>`;
}
function tournamentCard(record, context) {
  const date = record.date_label || dateIt(record.start, context.settings.site.timezone);
  return `<article class="entry-card"><div class="entry-card-body"><span class="item-kind">${escapeHtml(record.category || 'Torneo')}</span><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${date ? `<p>${escapeHtml(date)}</p>` : ''}${record.location ? `<p>${escapeHtml(record.location)}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Dettagli torneo <span aria-hidden="true">↗</span></a></div></article>`;
}
function gameCard(record, context) {
  return `<article class="entry-card"><div class="entry-card-body"><span class="item-kind">${dateIt(record.date, context.settings.site.timezone) || 'Partita'}</span><h3><a href="${attr(record._url)}">${escapeHtml(record.title)}</a></h3>${record.white || record.black ? `<p>${escapeHtml(record.white || '?')} – ${escapeHtml(record.black || '?')}${record.result ? ` · ${escapeHtml(record.result)}` : ''}</p>` : ''}<a class="text-link" href="${attr(record._url)}">Guarda la partita <span aria-hidden="true">↗</span></a></div></article>`;
}

function renderBlock(block, context) {
  const title = heading(block.heading);
  switch (block.type) {
    case 'text': return `<section class="content-section container">${title}<div class="prose">${markdown(block.body)}</div></section>`;
    case 'image_text': return `<section class="content-section container split"><div class="split-media">${image(block.image, block.alt)}</div><div>${title}<div class="prose">${markdown(block.body)}</div>${link(block.link, 'button')}</div></section>`;
    case 'gallery': return `<section class="content-section container">${title}<div class="gallery">${(block.images || []).map(item => `<figure>${image(item.image, item.alt)}${item.caption ? `<figcaption>${escapeHtml(item.caption)}</figcaption>` : ''}</figure>`).join('')}</div></section>`;
    case 'documents': {
      const items = (block.documents || []).map(ref => recordLink(ref, context)).filter(Boolean);
      return `<section class="content-section container">${title}<ul class="document-list">${items.map(documentCard).join('')}</ul></section>`;
    }
    case 'cards': return `<section class="content-section container">${title}<div class="card-grid">${(block.items || []).map(item => `<article class="info-card">${image(item.image, item.alt || '', 'info-card-image')}<h3>${escapeHtml(item.title)}</h3><div class="prose">${markdown(item.body)}</div>${link(item.link, 'text-link')}</article>`).join('')}</div></section>`;
    case 'people': return `<section class="content-section container">${title}<div class="people-grid">${(block.people || []).map(person => `<article class="person">${image(person.image, person.alt || '', 'person-image')}<div><h3>${escapeHtml(person.name)}</h3>${person.role ? `<p class="person-role">${escapeHtml(person.role)}</p>` : ''}<div class="prose">${markdown(person.bio)}</div></div></article>`).join('')}</div></section>`;
    case 'notice': return `<section class="content-section container"><div class="notice">${title}<div class="prose">${markdown(block.body)}</div>${link(block.link, 'button')}</div></section>`;
    case 'news_list': return `<section class="content-section container">${title}<div class="card-grid">${limit(newest(context.collections.news), block.limit || 6).map(item => newsCard(item, context)).join('')}</div></section>`;
    case 'tournament_list': return `<section class="content-section container">${title}<div class="card-grid">${limit(newest(context.collections.tournaments).filter(item => !block.category || block.category === 'all' || item.category === block.category), block.limit || 6).map(item => tournamentCard(item, context)).join('')}</div></section>`;
    case 'games_list': return `<section class="content-section container">${title}<div class="card-grid">${limit(newest(context.collections.games), block.limit || 6).map(item => gameCard(item, context)).join('')}</div></section>`;
    case 'game': {
      const record = recordLink(block.game, context);
      return record ? `<section class="content-section container">${title}${gameViewer(record)}</section>` : '';
    }
    case 'contact': return `<section class="content-section container">${title}${contactDetails(context.settings.club, block.show_map_link)}</section>`;
    case 'table': return `<section class="content-section container">${title}<div class="table-scroll"><table><thead><tr>${(block.columns || []).map(cell => `<th scope="col">${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${(block.rows || []).map(row => `<tr>${(row.cells || []).map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
    case 'video': {
      const src = safeUrl(block.file || block.url);
      const external = src && !block.file;
      return `<section class="content-section container">${title}<figure class="video">${src ? external ? videoEmbed(src, block.caption) : `<video controls preload="metadata" src="${attr(src)}"></video>` : ''}${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure></section>`;
    }
    default: throw new Error(`Blocco non renderizzato: ${block.type}`);
  }
}

function contactDetails(club, showMap) {
  return `<div class="contact-grid">${club.address ? `<div><h3>Sede</h3><p>${escapeHtml(club.address).replace(/\n/g, '<br>')}</p>${showMap && safeUrl(club.map_url) ? `<a class="text-link" href="${attr(club.map_url)}" rel="noopener noreferrer">Indicazioni <span aria-hidden="true">↗</span></a>` : ''}</div>` : ''}${club.hours?.length ? `<div><h3>Orari</h3><dl>${club.hours.map(item => `<div><dt>${escapeHtml(item.day)}</dt><dd>${escapeHtml(item.hours)}</dd></div>`).join('')}</dl>${club.hours_notice ? `<div class="prose">${markdown(club.hours_notice)}</div>` : ''}</div>` : ''}<div><h3>Contatti</h3>${club.email ? `<p><a href="mailto:${attr(club.email)}">${escapeHtml(club.email)}</a></p>` : ''}${club.phone ? `<p><a href="tel:${attr(club.phone.replace(/[^+\d]/g, ''))}">${escapeHtml(club.phone)}</a></p>` : ''}${club.social?.length ? `<ul>${club.social.map(item => `<li>${link(item)}</li>`).join('')}</ul>` : ''}</div></div>`;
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
  return embedded ? `<iframe src="${attr(embedded)}" title="${attr(caption || 'Video del circolo')}" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    : `<a class="video-link" href="${attr(url)}" rel="noopener noreferrer">Guarda il video <span aria-hidden="true">↗</span></a>`;
}

function gameViewer(record) {
  const pgn = record.pgn_text || (record.pgn_file ? fs.readFileSync(path.join(root, 'public', record.pgn_file.replace(/^\//, '')), 'utf8') : '');
  const id = `game-${record._file?.replace(/[^a-z0-9]/gi, '-') || 'embedded'}`;
  const games = pgn.trim().split(/(?=^\[Event\s+"[^"]*"\]\s*$)/m).filter(Boolean).map(source => {
    const parsed = new Chess();
    try { parsed.loadPgn(source); } catch (error) { throw new Error(`${record._file}: PGN non navigabile: ${error.message}`); }
    const replay = new Chess();
    const positions = [replay.fen()];
    const moves = parsed.history().map(san => { replay.move(san); positions.push(replay.fen()); return san; });
    return { positions, moves, comments: parsed.getComments?.() || [], label: parsed.header().Event || record.title };
  });
  if (!games.length) throw new Error(`${record._file}: PGN vuoto`);
  const data = Buffer.from(JSON.stringify(games)).toString('base64');
  return `<div class="game-viewer" data-games="${data}" data-orientation="${attr(record.orientation || 'white')}" id="${attr(id)}">${games.length > 1 ? `<label class="game-selector-label">Partita <select class="game-selector">${games.map((game, index) => `<option value="${index}">${escapeHtml(game.label || `Partita ${index + 1}`)}</option>`).join('')}</select></label>` : ''}<div class="game-board" role="img" aria-label="Scacchiera della partita"></div><div class="game-controls"><button type="button" data-step="first" aria-label="Posizione iniziale">⟪</button><button type="button" data-step="back" aria-label="Mossa precedente">‹</button><span class="game-move" aria-live="polite">Posizione iniziale</span><button type="button" data-step="next" aria-label="Mossa successiva">›</button><button type="button" data-step="last" aria-label="Ultima mossa">⟫</button><button type="button" data-step="flip" aria-label="Ruota scacchiera">Ruota</button></div><p class="game-comment" aria-live="polite"></p><div class="game-notation" aria-label="Mosse della partita"></div><details><summary>PGN completo, commenti e varianti</summary><pre>${escapeHtml(pgn)}</pre></details></div>`;
}

function navItems(items, depth = 0) {
  return (items || []).map(item => `<li>${link(item)}${depth < 2 && item.children?.length ? `<ul>${navItems(item.children, depth + 1)}</ul>` : ''}</li>`).join('');
}
function layout({ title, body, url, record = {}, context, type = 'page', date = '' }) {
  const { site, navigation, appearance, club } = context.settings;
  const base = safeUrl(site.url)?.replace(/\/$/, '') || canonicalBase;
  const canonical = `${base}${url}`;
  const seoTitle = record.seo?.title || title;
  const pageTitle = seoTitle === site.name ? seoTitle : `${seoTitle} | ${site.name || club.name || 'Circolo Scacchistico Rodigino'}`;
  const description = plain(record.seo?.description || record.excerpt || site.description).slice(0, 300);
  const socialImage = record.seo?.image || record.cover?.image || context.settings.home.seo?.image || club.image;
  const absoluteImage = socialImage ? (socialImage.startsWith('/') ? `${base}${socialImage}` : socialImage) : '';
  const colors = `--brand:${attr(appearance.primary_color || '#111111')};--accent:${attr(appearance.accent_color || '#ff7c0a')}`;
  const logo = club.image ? image(club.image, club.name || site.name || '', 'brand-logo', ' loading="eager"') : `<span class="brand-mark" aria-hidden="true">♜</span>`;
  const schema = structuredData({ site, club, url, title: seoTitle, description, type, date, image: absoluteImage });
  if (url !== '/') schema['@graph'].push({ '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: settingsName(context), item: `${base}/` }, { '@type': 'ListItem', position: 2, name: title, item: canonical }] });
  const schemaJson = JSON.stringify(schema).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="${attr(site.language || 'it')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(pageTitle)}</title><meta name="description" content="${attr(description)}"><link rel="canonical" href="${attr(canonical)}"><meta name="robots" content="${record.seo?.noindex ? 'noindex,follow' : 'index,follow'}"><meta property="og:type" content="${type === 'article' ? 'article' : 'website'}"><meta property="og:title" content="${attr(seoTitle)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${attr(canonical)}">${absoluteImage ? `<meta property="og:image" content="${attr(absoluteImage)}">` : ''}<meta name="twitter:card" content="${absoluteImage ? 'summary_large_image' : 'summary'}">${date ? `<meta property="article:published_time" content="${attr(date)}">` : ''}${appearance.favicon ? `<link rel="icon" href="${attr(appearance.favicon)}">` : ''}<link rel="stylesheet" href="/assets/site.css"><script src="/assets/site.js" defer></script><script src="/assets/pgn.js" defer></script><script type="application/ld+json">${schemaJson}</script><style>:root{${colors}}</style></head><body><a class="skip-link" href="#main">Vai al contenuto</a><header class="site-header"><div class="container header-row"><a class="brand" href="/">${logo}${club.image ? '' : `<span>${escapeHtml(site.name || club.name || 'Circolo Scacchistico Rodigino')}</span>`}</a><button class="menu-toggle" type="button" aria-controls="site-nav" aria-expanded="false">Menu</button><nav id="site-nav" aria-label="Navigazione principale"><ul>${navItems(navigation.menu)}<li><a href="/cerca/" aria-label="Cerca nel sito">Cerca</a></li></ul></nav></div></header><main id="main">${body}</main><footer class="site-footer"><div class="container footer-grid"><div><p class="footer-name">${escapeHtml(site.name || club.name || 'Circolo Scacchistico Rodigino')}</p>${navigation.footer ? `<div class="prose">${markdown(navigation.footer)}</div>` : ''}</div><nav aria-label="Collegamenti nel piè di pagina"><ul>${navItems(navigation.footer_links)}</ul></nav><div>${club.address ? `<p>${escapeHtml(club.address).replace(/\n/g, '<br>')}</p>` : ''}${club.email ? `<p><a href="mailto:${attr(club.email)}">${escapeHtml(club.email)}</a></p>` : ''}</div></div></footer></body></html>`;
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
    }
  }
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, outputMarker), 'Generato da scripts/build-site.mjs\n');
}

export function buildSite() {
  checkContent();
  const context = loadRecords();
  const { settings, collections } = context;
  if (!isPublished(settings.home)) throw new Error('La home è ancora bozza: pubblicarla nel CMS dopo la migrazione, prima del deploy');
  if (settings.site.url && settings.site.url.replace(/\/$/, '') !== canonicalBase) throw new Error(`Dominio canonico non atteso: ${settings.site.url}`);
  prepareDist();
  copyPublic();
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  for (const asset of ['site.css', 'site.js', 'pgn.js']) fs.copyFileSync(path.join(root, 'src', asset), path.join(dist, 'assets', asset));
  const pages = [];
  const add = (url, title, html, record = {}, date = '') => {
    writePage(url, html);
    pages.push({ url, title, date, noindex: Boolean(record.seo?.noindex) });
  };
  const home = settings.home;
  add('/', home.title, layout({ title: home.title, url: '/', record: home, context, body: `<div class="home-intro"><div class="container"><p class="eyebrow">${escapeHtml(settings.club.name || settings.site.name || '')}</p><h1>${escapeHtml(home.title)}</h1></div></div>${(home.sections || []).map(block => renderBlock(block, context)).join('')}` }), home);
  for (const page of published(collections.pages)) {
    const body = `${pageHeader(page.title)}${(page.sections || []).map(block => renderBlock(block, context)).join('')}`;
    add(page._url, page.title, layout({ title: page.title, url: page._url, record: page, context, body }), page);
  }
  for (const item of published(collections.news)) {
    const body = `${pageHeader(item.title, 'Notizie')}<article class="container article"><div class="article-meta"><time datetime="${attr(item.date)}">${dateIt(item.date, settings.site.timezone)}</time></div>${image(item.cover?.image, item.cover?.alt || '', 'article-cover')}${item.excerpt ? `<p class="article-lead">${escapeHtml(item.excerpt)}</p>` : ''}<div class="prose">${markdown(item.body)}</div>${item.images?.length ? `<div class="gallery">${item.images.map(img => `<figure>${image(img.image, img.alt)}${img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}${item.documents?.length ? `<h2>Documenti</h2><ul class="document-list">${item.documents.map(ref => recordLink(ref, context)).filter(Boolean).map(documentCard).join('')}</ul>` : ''}${item.games?.length ? `<h2>Partite</h2><div class="card-grid">${item.games.map(ref => recordLink(ref, context)).filter(Boolean).map(game => gameCard(game, context)).join('')}</div>` : ''}</article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body, type: 'article', date: item.date }), item, item.date);
  }
  for (const item of published(collections.tournaments)) {
    const body = `${pageHeader(item.title, 'Tornei')}<article class="container article">${image(item.cover?.image, item.cover?.alt || '', 'article-cover')}<dl class="fact-list">${item.date_label || item.start ? `<div><dt>Quando</dt><dd>${escapeHtml(item.date_label || dateIt(item.start, settings.site.timezone))}</dd></div>` : ''}${item.location ? `<div><dt>Dove</dt><dd>${escapeHtml(item.location)}</dd></div>` : ''}</dl><div class="prose">${markdown(item.body)}</div>${item.documents?.length ? `<h2>Documenti</h2><ul class="document-list">${item.documents.map(ref => recordLink(ref, context)).filter(Boolean).map(documentCard).join('')}</ul>` : ''}${item.links?.length ? `<h2>Collegamenti</h2><ul class="link-list">${item.links.map(value => `<li>${link(value, 'text-link')}</li>`).join('')}</ul>` : ''}</article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body }), item, item.start);
  }
  for (const item of published(collections.games)) {
    const body = `${pageHeader(item.title, 'Partite')}<article class="container article">${gameViewer(item)}<div class="prose">${markdown(item.body)}</div></article>`;
    add(item._url, item.title, layout({ title: item.title, url: item._url, record: item, context, body }), item, item.date);
  }
  for (const item of published(collections.documents)) {
    const body = `${pageHeader(item.title, 'Documenti')}<article class="container article"><div class="prose">${markdown(item.description)}</div><ul class="document-list">${documentCard(item)}</ul></article>`;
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
    const list = url === '/documenti/' ? `<ul class="document-list">${records.map(card).join('')}</ul>` : `<div class="card-grid">${records.map(item => card(item, context)).join('')}</div>`;
    add(url, title, layout({ title, url, context, body: `${pageHeader(title)}<section class="content-section container">${list}</section>` }));
  }
  const searchBody = `${pageHeader('Cerca nel sito')}<section class="content-section container" id="site-search"><form class="search-box" role="search"><label class="visually-hidden" for="search-query">Termine da cercare</label><input id="search-query" name="q" type="search" placeholder="Cerca notizie, tornei, partite e pagine" required><button type="submit">Cerca</button></form><div class="search-results" aria-live="polite"></div></section>`;
  add('/cerca/', 'Cerca nel sito', layout({ title: 'Cerca nel sito', url: '/cerca/', record: { seo: { noindex: true } }, context, body: searchBody }), { seo: { noindex: true } });
  const searchRecords = [
    { url: '/', title: home.title, description: settings.site.description, text: (home.sections || []).map(block => JSON.stringify(block)).join(' ') },
    ...published(collections.pages).map(item => ({ url: item._url, title: item.title, description: item.seo?.description || '', text: JSON.stringify(item.sections || []) })),
    ...['news', 'tournaments', 'games', 'documents'].flatMap(name => published(collections[name]).map(item => ({ url: item._url, title: item.title, description: item.excerpt || item.seo?.description || '', text: [item.body, item.description, item.location, item.date_label].filter(Boolean).join(' ') })))
  ];
  fs.writeFileSync(path.join(dist, 'search-index.json'), JSON.stringify(searchRecords).replace(/</g, '\\u003c'));
  fs.writeFileSync(path.join(dist, 'page-manifest.json'), JSON.stringify(pages, null, 2) + '\n');
  console.log(`Build completata: ${pages.length} pagine in ${dist}`);
  return pages;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) buildSite();
