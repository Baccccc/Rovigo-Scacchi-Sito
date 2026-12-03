// Link ai file caricati, scritti nel testo dal CMS.
//
// Nella finestra «Link» dell'editor di Pages CMS si scrive un indirizzo a mano: il CMS
// non permette di scegliere un file dalla libreria. Per non far cercare e copiare
// l'indirizzo pubblico, nel link basta scrivere il NOME del file, come si vede nella
// libreria (es. «Bando torneo 2026.pdf», oppure «Documenti tornei/Bando torneo 2026.pdf»
// se lo stesso nome esiste in più cartelle). Qui il nome diventa l'indirizzo pubblico.
//
// Il nome si riconosce anche se cambiano maiuscole, accenti, spazi, trattini o trattini
// bassi (molti file importati hanno «-» al posto degli spazi) e anche senza estensione.
// Se il nome non corrisponde a nessun file, o a più file, il testo resta senza link e
// il build scrive un avviso: la pubblicazione non si blocca (regola 6 di AGENTS.md).
//
// Il plugin fa anche leggere i link con spazi nel percorso, come
// [Bando](/media/documents/Documenti tornei/Bando.pdf), che il Markdown standard
// mostrerebbe come testo grezzo.

const EXTENSION = /\.[a-z0-9]{2,5}$/i;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };

const normalize = value => value
  .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
  .toLowerCase()
  .replace(/[\s\-_]+/g, '-')
  .replace(/-*([./])-*/g, '$1')
  .replace(/^-+|-+$/g, '');

const segments = value => value.split('/').filter(Boolean);

// Un link «a nome di file»: niente schema (https:, mailto:), niente percorso assoluto,
// niente ancora o query. Anche «media/documents/x.pdf» senza barra iniziale.
export function isFileNameLink(href) {
  const value = String(href ?? '').trim();
  return Boolean(value) && !SCHEME.test(value) && !/^[/#?]/.test(value) && !/^www\./i.test(value);
}

// Trova il file per nome. media: elenco di indirizzi pubblici (/media/...).
// Restituisce { url } oppure { problem: 'missing' | 'ambiguous', candidates }.
export function resolveFileLink(href, media) {
  const typed = segments(decode(String(href).trim()).replace(/^\.\//, '').replace(/^media\//i, ''));
  if (!typed.length) return { problem: 'missing', candidates: [] };
  const files = [...media].map(url => ({ url, parts: segments(decode(url).replace(/^\/media\//, '')) }));
  const hasExtension = EXTENSION.test(typed.at(-1));
  const matchWith = (transform, dropExtension) => files.filter(({ parts }) => {
    if (parts.length < typed.length) return false;
    const tail = parts.slice(-typed.length);
    return tail.every((part, i) => {
      const own = dropExtension && i === tail.length - 1 ? part.replace(EXTENSION, '') : part;
      return transform(own) === transform(typed[i]);
    });
  });
  const attempts = [[value => value.normalize('NFC'), false], [normalize, false]];
  if (!hasExtension) attempts.push([normalize, true]);
  for (const [transform, dropExtension] of attempts) {
    const found = matchWith(transform, dropExtension);
    if (found.length === 1) return { url: found[0].url };
    if (found.length > 1) return { problem: 'ambiguous', candidates: found.map(file => file.url) };
  }
  return { problem: 'missing', candidates: [] };
}

// Il nome più corto da scrivere nel link per indicare proprio quel file:
// solo il nome se basta, altrimenti anche le cartelle, dalla più vicina.
export function suggestName(url, media) {
  const parts = segments(decode(url).replace(/^\/media\//, ''));
  for (let size = 1; size <= parts.length; size++) {
    const typed = parts.slice(-size).join('/');
    if (resolveFileLink(typed, media).url === url) return typed;
  }
  return parts.join('/');
}

// Link con spazi nella destinazione: [testo](percorso con spazi) o con titolo tra virgolette.
// markdown-it accetta solo destinazioni senza spazi o tra < >. Si attiva solo dove il
// link standard non funziona, quindi non cambia i link già validi.
function spacedLink(state, silent) {
  const { src, posMax } = state;
  if (src.charCodeAt(state.pos) !== 0x5b /* [ */) return false;
  const labelStart = state.pos + 1;
  const labelEnd = state.md.helpers.parseLinkLabel(state, state.pos, true);
  if (labelEnd < 0 || src.charCodeAt(labelEnd + 1) !== 0x28 /* ( */) return false;
  let pos = labelEnd + 2;
  let depth = 0;
  const destStart = pos;
  for (; pos < posMax; pos++) {
    const code = src.charCodeAt(pos);
    if (code === 0x0a || code === 0x3c /* < */ || code === 0x3e /* > */) return false;
    if (code === 0x5c /* \ */) { pos++; continue; }
    if (code === 0x28) depth++;
    if (code === 0x29 /* ) */) { if (depth === 0) break; depth--; }
  }
  if (pos >= posMax) return false;
  let destination = src.slice(destStart, pos).trim();
  let title = '';
  const titled = /^(.*?)\s+"([^"]*)"$/.exec(destination);
  if (titled) [, destination, title] = titled;
  if (!/\s/.test(destination)) return false;
  const href = state.md.normalizeLink(destination.replace(/\\([()])/g, '$1'));
  if (!state.md.validateLink(href)) return false;
  if (!silent) {
    const oldPosMax = state.posMax;
    state.pos = labelStart;
    state.posMax = labelEnd;
    const open = state.push('link_open', 'a', 1);
    open.attrs = [['href', href]];
    if (title) open.attrs.push(['title', title]);
    state.linkLevel++;
    state.md.inline.tokenize(state);
    state.linkLevel--;
    state.push('link_close', 'a', -1);
    state.posMax = oldPosMax;
  }
  state.pos = pos + 1;
  return true;
}

// options.resolve(href) → indirizzo pubblico, oppure '' per lasciare il testo senza link.
// Chiamato solo per i link a nome di file. Senza resolve i link restano come sono.
export default function fileLinksPlugin(md, options = {}) {
  md.inline.ruler.before('link', 'spaced_link', spacedLink);
  md.core.ruler.push('file_links', state => {
    if (typeof options.resolve !== 'function') return;
    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) continue;
      const children = block.children;
      for (let i = 0; i < children.length; i++) {
        const token = children[i];
        if (token.type !== 'link_open') continue;
        const href = token.attrGet('href');
        if (!isFileNameLink(href)) continue;
        const target = options.resolve(href);
        if (target) { token.attrSet('href', target); continue; }
        // Nessun file: si toglie il link e resta il testo.
        let depth = 0;
        for (let j = i; j < children.length; j++) {
          if (children[j].type === 'link_open') depth++;
          if (children[j].type === 'link_close' && --depth === 0) { children.splice(j, 1); break; }
        }
        children.splice(i, 1);
        i--;
      }
    }
  });
}
