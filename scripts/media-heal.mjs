import fs from 'node:fs';
import path from 'node:path';

// Se un file media viene spostato o rinominato dal CMS, i contenuti che lo citano
// restano con il vecchio percorso. Qui il build ritrova il file: cerca lo stesso nome
// in public/media e, se ce n'è uno solo, usa quel percorso. Se ce ne sono due o nessuno,
// non cambia nulla e il controllo normale segnala il problema.

const walk = dir => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
  : [];

export function indexMedia(root) {
  const publicDir = path.join(root, 'public');
  const byName = new Map();
  const all = new Set();
  for (const file of walk(path.join(publicDir, 'media'))) {
    const url = '/' + path.relative(publicDir, file).split(path.sep).join('/');
    all.add(url.normalize('NFC'));
    const name = path.posix.basename(url).normalize('NFC');
    byName.set(name, [...(byName.get(name) || []), url]);
  }
  return { byName, all };
}

const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };

// Restituisce il percorso corretto, oppure null se non serve o non è possibile cambiarlo.
export function findMovedMedia(value, index) {
  if (typeof value !== 'string' || !value.startsWith('/media/')) return null;
  const decoded = decode(value).normalize('NFC');
  if (index.all.has(decoded)) return null;
  const candidates = index.byName.get(path.posix.basename(decoded));
  return candidates?.length === 1 ? candidates[0] : null;
}

// Corregge in place tutti i percorsi /media/ spostati dentro un oggetto YAML già letto.
// Le chiavi "from" dei redirect sono vecchi indirizzi da non toccare: si salta.
export function healMediaPaths(node, index, { onFix = () => {}, encodeKeys = ['to'], skipKeys = ['from'] } = {}) {
  let count = 0;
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
    const fixed = findMovedMedia(value, index);
    if (!fixed) return value;
    const result = encodeKeys.includes(key) ? fixed.replace(/ /g, '%20') : fixed;
    onFix(value, result);
    count += 1;
    return result;
  };
  visit(node, '');
  return count;
}
