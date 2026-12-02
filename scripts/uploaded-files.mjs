import fs from 'node:fs';
import path from 'node:path';

// Elenco di consultazione dei file caricati dal CMS in public/media.
// Serve a chi usa il CMS e non ha GitHub: ogni file ha il suo indirizzo pubblico.
// Espone solo ciò che è già servito dal sito (cartelle `media` di .pages.yml, estensioni ammesse).

const collator = new Intl.Collator('it', { sensitivity: 'base', numeric: true });
const walk = dir => fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : entry.isFile() ? [path.join(dir, entry.name)] : [])
  : [];

export function collectUploadedFiles(root, mediaConfigs) {
  return mediaConfigs.map(media => {
    const base = path.join(root, media.input);
    const extensions = new Set((media.extensions || []).map(value => value.toLowerCase()));
    const files = walk(base)
      .filter(file => extensions.has(path.extname(file).slice(1).toLowerCase()))
      .map(file => {
        const relative = path.relative(base, file).split(path.sep).join('/').normalize('NFC');
        const parts = relative.split('/');
        return {
          name: parts.at(-1),
          folder: parts.slice(0, -1).join(' / '),
          url: encodeURI(`${media.output}/${relative}`),
          extension: path.extname(file).slice(1).toLowerCase(),
          size: fs.statSync(file).size
        };
      })
      .sort((a, b) => collator.compare(a.folder, b.folder) || collator.compare(a.name, b.name));
    return { name: media.name, label: media.label, files };
  });
}

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}
