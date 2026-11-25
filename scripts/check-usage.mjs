import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { config, collectionFiles, root } from './cms-contract.mjs';

const escaped = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function findContentUsages(target, records, origin = 'https://rovigoscacchi.it') {
  if (typeof target !== 'string' || !/^(content\/|public\/media\/|public\/wp-content\/uploads\/)/.test(target) || target.split('/').some(part => part === '..' || part === '.') || /[\\\x00-\x1f?#]/.test(target)) throw Error('Indica il percorso di una scheda o di un file media del sito.');
  const normalized = target.replace(/\/+$/, '');
  const publicPath = normalized.startsWith('public/') ? normalized.slice(6) : null;
  const candidates = [normalized, ...(publicPath ? [publicPath, origin + publicPath, encodeURI(publicPath), origin + encodeURI(publicPath)] : [])];
  const patterns = [...new Set(candidates)].map(candidate => new RegExp(`(?<![\\w./%-])${escaped(candidate)}(?=$|[\\s"'<>()[\\]?#/])`));
  const uses = [];
  const visit = (source, value, field) => {
    if (typeof value === 'string' && patterns.some(pattern => pattern.test(value))) uses.push({source, field});
    else if (Array.isArray(value)) value.forEach((item, index) => visit(source, item, `${field}[${index}]`));
    else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => visit(source, item, field ? `${field}.${key}` : key));
  };
  for (const [source, data] of records) if (source !== normalized) visit(source, data, '');
  // The gallery reads this folder automatically, without individual file references.
  if (normalized === 'public/media/images' || normalized === 'public/media/images/galleria' || normalized.startsWith('public/media/images/galleria/')) uses.push({source:'Galleria automatica del sito', field:'public/media/images/galleria'});
  return uses;
}

export function usageReport(target, records) {
  const uses = findContentUsages(target, records);
  const code = value => '`' + String(value).replace(/[`\r\n]/g, '') + '`';
  return `## Utilizzi di ${code(target)}\n\n` + (uses.length
    ? `Trovati ${uses.length} utilizzi. Prima di eliminare, aggiorna questi contenuti dal CMS:\n\n${uses.map(use => `- ${code(use.source)}: ${code(use.field)}`).join('\n')}\n`
    : 'Nessun riferimento trovato nei contenuti correnti.\n') + '\nQuesto controllo non modifica o elimina nulla. Non controlla link esterni, CSS o JavaScript. La cancellazione nativa non blocca i file in uso.\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const payload = process.env.CMS_ACTION_PAYLOAD ? JSON.parse(process.env.CMS_ACTION_PAYLOAD) : null;
  const target = payload?.context?.path || process.argv[2];
  const records = new Map(config.content.flatMap(collection => collectionFiles(collection).map(file => [file, parse(fs.readFileSync(path.join(root, file), 'utf8'))])));
  const report = usageReport(target, records);
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
