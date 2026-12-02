import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adminRedirects } from './seo.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const pages = JSON.parse(fs.readFileSync(path.join(dist, 'page-manifest.json'), 'utf8'));
const redirectRules = fs.readFileSync(path.join(dist, '_redirects'), 'utf8').split(/\r?\n/).filter(Boolean).map(line => line.split(/\s+/));
const redirects = new Map(redirectRules.map(([from, to]) => [from, to]));
const origin = 'https://rovigoscacchi.it';
const errors = [];
const expected = new Set();

for (const [from, to, status, ...extra] of redirectRules) {
  if (adminRedirects.some(([adminFrom, adminTo]) => adminFrom === from && adminTo === to) && status === '302' && !extra.length) continue;
  if (!from?.startsWith('/') || !to?.startsWith('/') || status !== '301' || extra.length) errors.push(`Redirect non valido: ${[from, to, status, ...extra].join(' ')}`);
  const toPath = (() => { try { return decodeURIComponent(to || ''); } catch { return to || ''; } })();
  if (to && !fs.existsSync(path.join(dist, toPath.replace(/^\//, ''), 'index.html')) && !fs.existsSync(path.join(dist, toPath.replace(/^\//, ''))) && !redirects.has(to)) errors.push(`Redirect ${from}: destinazione mancante ${to}`);
}

function assetPath(value) {
  const parsed = new URL(value, origin);
  if (parsed.origin !== origin) return null;
  const name = decodeURIComponent(parsed.pathname);
  if (name.includes('..') || name.includes('\\')) return null;
  return path.join(dist, name.replace(/^\//, ''));
}

for (const page of pages) {
  const url = page.url;
  const htmlFile = path.join(dist, url.replace(/^\//, ''), 'index.html');
  if (!fs.existsSync(htmlFile)) { errors.push(`${url}: HTML mancante`); continue; }
  const html = fs.readFileSync(htmlFile, 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1]?.trim();
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/i)?.[1];
  const robot = html.match(/<meta name="robots" content="([^"]*)"/i)?.[1] || '';
  const h1 = [...html.matchAll(/<h1\b/gi)].length;
  if (!title) errors.push(`${url}: title vuoto`);
  if (description === '') errors.push(`${url}: meta description presente ma vuota`);
  if (canonical !== `${origin}${url}`) errors.push(`${url}: canonical errato (${canonical})`);
  if (h1 !== 1) errors.push(`${url}: ${h1} H1, atteso uno`);
  if (!/<html\s+lang="it(?:-IT)?"/i.test(html)) errors.push(`${url}: lingua HTML mancante`);
  if (!/<meta property="og:title"/i.test(html) || !/<meta property="og:url"/i.test(html)) errors.push(`${url}: Open Graph incompleto`);
  if (page.noindex ? !/noindex/i.test(robot) : /noindex/i.test(robot)) errors.push(`${url}: robots meta non coerente con manifest`);
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  if (!jsonLd.length) errors.push(`${url}: JSON-LD assente`);
  for (const item of jsonLd) { try { JSON.parse(item[1]); } catch { errors.push(`${url}: JSON-LD non valido`); } }
  for (const image of html.matchAll(/<img\b([^>]*)>/gi)) if (!/\balt="[^"]*"/i.test(image[1])) errors.push(`${url}: immagine senza attributo alt`);
  for (const link of html.matchAll(/\b(?:href|src)="([^"]+)"/gi)) {
    const href = link[1].replace(/&amp;/g, '&');
    if (/^(?:#|mailto:|tel:|data:)/i.test(href)) continue;
    let parsed;
    try { parsed = new URL(href, `${origin}${url}`); } catch { errors.push(`${url}: link non valido ${href}`); continue; }
    if (parsed.origin !== origin) continue;
    const target = assetPath(parsed.href);
    if (target && !fs.existsSync(target) && !fs.existsSync(path.join(target, 'index.html')) && !redirects.has(parsed.pathname)) errors.push(`${url}: percorso interno mancante ${parsed.pathname}`);
  }
  if (!page.noindex) expected.add(`${origin}${url}`);
}

const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
const actual = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].replace(/&amp;/g, '&')));
for (const url of expected) if (!actual.has(url)) errors.push(`Sitemap: manca ${url}`);
for (const url of actual) if (!expected.has(url)) errors.push(`Sitemap: URL inatteso ${url}`);
if (!fs.readFileSync(path.join(dist, 'robots.txt'), 'utf8').includes(`${origin}/sitemap.xml`)) errors.push('robots.txt: sitemap mancante');

if (errors.length) throw new Error(`Output non valido (${errors.length} problemi):\n${errors.slice(0, 60).join('\n')}${errors.length > 60 ? '\n…' : ''}`);
console.log(`Output verificato: ${pages.length} pagine, ${actual.size} in sitemap, link interni e metadati coerenti.`);
