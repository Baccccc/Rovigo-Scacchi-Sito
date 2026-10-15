import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { z } from 'zod';
import { config, rawConfig, root, checkContent, warnings } from './cms-contract.mjs';
// Execute the actual upstream schema, with only its UI registry import replaced.
const source = fs.readFileSync(path.join(root,'vendor/pages-cms/config-schema.ts'),'utf8');
const registry = fs.readFileSync(path.join(root,'vendor/pages-cms/registry.ts'),'utf8');
const fieldTypes = new Set([...registry.matchAll(/registerField\("([^"]+)"/g)].map(m=>m[1]));
if(fieldTypes.size!==12) throw new Error('Review upstream field registry');
const adapted = source.replace('import { z } from "zod";','').replace('import { fieldTypes } from "@/fields/registry";','').replace('export { ConfigSchema };','return ConfigSchema;');
if(adapted===source || /\bimport\s/.test(adapted)) throw new Error('Review schema adapter');
const js = ts.transpileModule(adapted,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const schema = new Function('z','fieldTypes',js)(z,fieldTypes);
const result = schema.safeParse(rawConfig);
if(!result.success) throw new Error(JSON.stringify(result.error.issues,null,2));
// Validate raw config: upstream Zod strips options, so never use its parsed output as data.
function fields(list) {
  for(const f of list) {
    if(f.type==='reference' && !config.content.some(c=>c.name===f.options.collection && c.type==='collection')) throw new Error(`Unknown reference: ${f.name}`);
    if(['file','image','rich-text'].includes(f.type) && f.options?.media && !config.media.some(m=>m.name===f.options.media)) throw new Error(`Unknown media: ${f.name}`);
    if(f.fields) fields(f.fields);
    for(const b of f.blocks || []) fields(b.fields);
  }
}
for(const c of config.content) fields(c.fields);
console.log(`Pages CMS: configurazione valida sullo schema ufficiale; ${config.content.length} sezioni, ${checkContent()} file contenuto verificati.`);
for(const message of warnings) console.warn(`Avviso (non blocca la pubblicazione): ${message}`);
// On GitHub the summary page shows the warnings to whoever pressed "Controlla il sito" in the CMS.
if(process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, warnings.length
  ? `## Avvisi sui contenuti\n\nIl sito si pubblica lo stesso. Correggi questi punti quando puoi:\n\n${warnings.map(w=>`- ${w}`).join('\n')}\n`
  : '## Contenuti in ordine\n\nNessun avviso.\n');
