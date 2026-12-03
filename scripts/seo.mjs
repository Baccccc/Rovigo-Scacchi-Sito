import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { healMediaPaths, indexMedia } from './media-heal.mjs';
import { safeUrl } from './urls.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const canonicalOrigin = 'https://rovigoscacchi.it';
// Scorciatoia fissa al pannello di Pages CMS: rovigoscacchi.it/admin apre il CMS.
export const adminRedirects = [['/admin', 'https://app.pagescms.org/'], ['/admin/', 'https://app.pagescms.org/']];

function fail(message) {
  throw new Error(`SEO: ${message}`);
}

function localPath(value, label) {
  if (typeof value !== 'string' || !/^\/(?!\/)[^\s?#]*$/.test(value)) {
    fail(`${label} deve essere un percorso locale senza query o frammenti: ${String(value)}`);
  }
  if (value.includes('..') || value.includes('\\')) fail(`${label} contiene un segmento non sicuro: ${value}`);
  return value;
}

function xml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);
}

export function canonicalUrl(url) {
  return new URL(localPath(url, 'URL della pagina'), canonicalOrigin).href;
}

export function structuredData({ site = {}, club = {}, url, title, description, type, date, image }) {
  const pageUrl = canonicalUrl(url);
  const organizationId = `${canonicalOrigin}/#organization`;
  const websiteId = `${canonicalOrigin}/#website`;
  const organization = {
    '@type': 'SportsOrganization',
    '@id': organizationId,
    name: club.name || site.name,
    url: `${canonicalOrigin}/`,
    sport: 'Chess'
  };
  const addresses = [club.administrative_address, club.operational_address].filter(Boolean);
  if (addresses.length) organization.address = addresses;
  if (club.email) organization.email = club.email;
  if (club.phone) organization.telephone = club.phone;
  const sameAs = (club.social || []).map(item => item?.url).filter(value => /^https:\/\/[^\s]+$/.test(value || ''));
  if (sameAs.length) organization.sameAs = sameAs;
  const website = {
    '@type': 'WebSite',
    '@id': websiteId,
    name: site.name || club.name,
    url: `${canonicalOrigin}/`,
    inLanguage: site.language || 'it'
  };
  const isArticle = type === 'article' || type === 'news' || type === 'BlogPosting';
  const page = {
    '@type': isArticle ? 'BlogPosting' : 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: title || site.name || club.name,
    isPartOf: { '@id': websiteId },
    inLanguage: site.language || 'it'
  };
  if (description) page.description = description;
  if (isArticle) {
    page.headline = title;
    page.mainEntityOfPage = pageUrl;
    page.publisher = { '@id': organizationId };
    if (date) page.datePublished = date;
  } else {
    page.about = { '@id': organizationId };
  }
  const imageUrl = safeUrl(image);
  if (imageUrl && /^(?:https:\/\/|\/)/.test(imageUrl)) {
    page.image = imageUrl.startsWith('/') ? new URL(imageUrl, canonicalOrigin).href : imageUrl;
  }
  return { '@context': 'https://schema.org', '@graph': [organization, website, page] };
}

export function generateSeoFiles({ dist, site, pages }) {
  if (!site || site.url?.replace(/\/$/, '') !== canonicalOrigin) {
    fail(`content/settings/site.yaml deve dichiarare url: ${canonicalOrigin}`);
  }
  if (!Array.isArray(pages)) fail('Manifest delle pagine mancante');
  const output = path.resolve(dist);
  if (!fs.existsSync(output) || !fs.statSync(output).isDirectory()) fail(`Directory di build assente: ${output}`);

  const seenPages = new Set();
  const indexed = [];
  for (const page of pages) {
    if (!page || typeof page !== 'object') fail('Voce del manifest non valida');
    const url = localPath(page.url, 'URL della pagina');
    if (seenPages.has(url)) fail(`Pagina duplicata nel manifest: ${url}`);
    seenPages.add(url);
    if (page.noindex === true) continue;
    const html = path.join(output, url.slice(1), 'index.html');
    if (!fs.existsSync(html)) fail(`Pagina indicizzabile senza HTML generato: ${url}`);
    if (page.lastmod !== undefined && page.lastmod !== null && page.lastmod !== '' &&
        (typeof page.lastmod !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(page.lastmod) ||
         Number.isNaN(Date.parse(page.lastmod)) || new Date(page.lastmod).toISOString().slice(0, 10) !== page.lastmod)) {
      fail(`Data ultima modifica non valida per ${url}: ${String(page.lastmod)}`);
    }
    indexed.push(page);
  }
  if (!seenPages.has('/')) fail('La homepage manca nel manifest');
  if (indexed.length === 0) fail('Nessuna pagina indicizzabile');
  indexed.sort((a, b) => a.url.localeCompare(b.url, 'it'));

  const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...indexed.map(page => `  <url><loc>${xml(canonicalUrl(page.url))}</loc>${page.lastmod ? `<lastmod>${page.lastmod}</lastmod>` : ''}</url>`),
    '</urlset>', ''].join('\n');
  const robots = `User-agent: *\nDisallow: /cdn-cgi/\n\nSitemap: ${canonicalOrigin}/sitemap.xml\n`;

  const redirects = Array.isArray(site.redirects) ? site.redirects : [];
  if (redirects.length > 2000) fail('Troppi redirect statici per Cloudflare Workers');
  const redirectMap = new Map();
  for (const rule of redirects) {
    const from = localPath(rule?.from, 'Origine del redirect');
    const to = localPath(rule?.to, 'Destinazione del redirect');
    if (from === to) fail(`Redirect verso se stesso: ${from}`);
    if (from === '/' || seenPages.has(from)) fail(`Il redirect nasconderebbe una pagina pubblicata: ${from}`);
    if (redirectMap.has(from)) fail(`Origine del redirect duplicata: ${from}`);
    if (adminRedirects.some(([admin]) => admin === from)) fail(`Percorso riservato al pannello admin: ${from}`);
    redirectMap.set(from, to);
  }
  for (const from of redirectMap.keys()) {
    const visited = new Set();
    let current = from;
    while (redirectMap.has(current)) {
      if (visited.has(current)) fail(`Ciclo nei redirect: ${from}`);
      visited.add(current);
      current = redirectMap.get(current);
    }
  }
  const redirectFile = [
    ...adminRedirects.map(([from, to]) => `${from} ${to} 302`),
    ...[...redirectMap].map(([from, to]) => `${from} ${to} 301`)
  ].join('\n');

  fs.writeFileSync(path.join(output, 'sitemap.xml'), sitemap);
  fs.writeFileSync(path.join(output, 'robots.txt'), robots);
  fs.writeFileSync(path.join(output, '_redirects'), redirectFile ? `${redirectFile}\n` : '');
  return { indexedPages: indexed.length, redirects: redirects.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(projectRoot, process.argv[2] || 'dist');
  const site = parse(fs.readFileSync(path.join(projectRoot, 'content/settings/site.yaml'), 'utf8'));
  healMediaPaths(site, indexMedia(projectRoot));
  const pages = JSON.parse(fs.readFileSync(path.join(dist, 'page-manifest.json'), 'utf8'));
  console.log(generateSeoFiles({ dist, site, pages }));
}
