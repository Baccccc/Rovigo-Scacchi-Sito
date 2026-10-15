import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const rawConfig = parse(fs.readFileSync(path.join(root,'.pages.yml'),'utf8'));
const flattenContent = entries => entries.flatMap(entry => entry.type === 'group' ? flattenContent(entry.items) : [entry]);
export const config = { ...rawConfig, content: flattenContent(rawConfig.content) };
const fail = (at,message) => { throw new Error(`${at}: ${message}`); };
const empty = v => v === undefined || v === null || v === '';
const pathWithin = (base,relative) => {
  const resolved = path.resolve(base,relative);
  if(!resolved.startsWith(path.resolve(base)+path.sep)) fail(relative,'Percorso fuori dal repository');
  return resolved;
};
export function validateFields(fields,data,at='content',context={}) {
  if(!data || typeof data!=='object' || Array.isArray(data)) fail(at,'Oggetto richiesto');
  const known = new Set(fields.map(f=>f.name));
  for(const key of Object.keys(data)) if(!known.has(key)) fail(`${at}.${key}`,'Campo senza editor CMS: aggiungerlo allo schema prima di usarlo');
  for(const field of fields) {
    const value = data[field.name], loc = `${at}.${field.name}`;
    if(empty(value)) { if(field.required) fail(loc,'Campo obbligatorio'); continue; }
    if(field.list) {
      if(!Array.isArray(value)) fail(loc,'Lista richiesta');
      for(const [i,v] of value.entries()) validateValue({...field,list:false},v,`${loc}[${i}]`,context);
    } else validateValue(field,value,loc,context);
  }
}
function validateValue(f,value,at,context) {
  if(f.type==='object') return validateFields(f.fields,value,at,context);
  if(f.type==='block') {
    const key = f.blockKey || '_block', block = f.blocks.find(b=>b.name===value?.[key]);
    if(!block) fail(at,'Tipo di sezione sconosciuto');
    const {[key]:kind,...data} = value;
    return validateFields(block.fields,data,at,context);
  }
  if(f.type==='boolean') { if(typeof value!=='boolean') fail(at,'Booleano richiesto'); return; }
  if(f.type==='number') {
    if(typeof value!=='number' || !Number.isFinite(value)) fail(at,'Numero richiesto');
    if(f.options?.min!==undefined && value<f.options.min || f.options?.max!==undefined && value>f.options.max) fail(at,'Numero fuori intervallo');
    return;
  }
  if(f.type==='reference' && f.options?.multiple) {
    if(!Array.isArray(value)) fail(at,'Lista di riferimenti richiesta');
    for(const v of value) validateValue({...f,options:{...f.options,multiple:false}},v,at,context);
    return;
  }
  if(typeof value!=='string') fail(at,'Testo richiesto');
  if(f.pattern && !new RegExp(typeof f.pattern==='string'?f.pattern:f.pattern.regex).test(value)) fail(at,'Formato non valido');
  if(f.type==='select' && !f.options.values.map(v=>typeof v==='object'?v.value:v).includes(value)) fail(at,'Valore non ammesso');
  if(f.type==='date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value)) fail(at,'Data non valida, usare AAAA-MM-GG');
  if(f.name==='url' || f.name.endsWith('map_url')) {
    if(!/^(https:\/\/[^\s]+|\/(?!\/)[^\s]*|mailto:[^\s]+|tel:[^\s]+|#[^\s]+)$/.test(value)) fail(at,'Usare un percorso locale o un URL https, mailto, tel');
  }
  if(f.name.endsWith('map_embed_url')) {
    let url;
    try { url=new URL(value); } catch { fail(at,'URL Google Maps per incorporamento non valido'); }
    if(url.protocol!=='https:' || !['www.google.com','maps.google.com'].includes(url.hostname) ||
      !(url.pathname==='/maps' && url.searchParams.get('output')==='embed' ||
        url.pathname==='/maps/embed' && url.searchParams.has('pb')))
      fail(at,'Usare un URL di incorporamento Google Maps');
  }
  if(f.type==='rich-text' && /<\/?[a-z][^>]*>|\[\/?(?:table|cz_\w+|rpb\w*)\b/i.test(value)) fail(at,'HTML o shortcode WordPress da convertire in contenuto editabile');
  if(f.type==='image' || f.type==='file') {
    const media = config.media.find(m=>m.name===f.options?.media);
    if(!media || !value.startsWith(media.output+'/')) fail(at,'File fuori dalla libreria media prevista');
    const extension = path.extname(value).slice(1).toLowerCase();
    if(!media.extensions.includes(extension)) fail(at,'Estensione non consentita');
    const file = pathWithin(root,'public'+value);
    if(context.checkFiles && !fs.existsSync(file)) fail(at,'File media mancante');
  }
  if(f.type==='reference') {
    const collection = config.content.find(c=>c.name===f.options.collection);
    if(!collection || !value.startsWith(collection.path+'/') || !value.endsWith('.yaml')) fail(at,'Riferimento alla raccolta errata');
    pathWithin(root,value);
    if(context.records && !context.records.has(value)) fail(at,'Riferimento inesistente');
    if(context.records && context.published && context.records.get(value)?.status && context.records.get(value).status!=='published') fail(at,'Un contenuto pubblicato richiama una bozza o un archivio');
  }
}
export function publicUrl(collection,filename) {
  const slug = path.basename(filename,'.yaml');
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fail(filename,'Nome file non valido: usare minuscole e trattini');
  if(collection.startsWith('pages') || collection==='news') {
    if(['index','home','corsi','partite','tornei','documenti','404','robots','sitemap'].includes(slug)) fail(filename,'Percorso riservato');
    return `/${slug}/`;
  }
  return ({courses:'/corsi/',games:'/partite/',tournaments:'/tornei/',documents:'/documenti/'})[collection]?.concat(slug,'/') ?? null;
}
export function isPublished(record) { return record.status==='published'; }
export function validateRecord(name,data,context={}) {
  if(name==='site') {
    if(!data || typeof data!=='object' || Array.isArray(data)) fail('site','Impostazioni tecniche non valide');
    if(data.url) validateValue({name:'url',type:'string'},data.url,'site.url',context);
    if(data.redirects && (!Array.isArray(data.redirects) || data.redirects.some(rule=>!/^\/(?!\/)[^\s]*$/.test(rule.from) || !/^\/(?!\/)[^\s]*$/.test(rule.to)))) fail('site.redirects','Percorso di reindirizzamento non valido');
    return data;
  }
  const schema = config.content.find(c=>c.name===name);
  if(!schema) fail(name,'Raccolta non prevista');
  validateFields(schema.fields,data,name,{...context,published:isPublished(data)});
  if(name==='games') {
    if(data.pgn_file && data.pgn_text) fail(name,'Usare file PGN oppure testo PGN, non entrambi');
    if(isPublished(data) && !data.pgn_file && !data.pgn_text) fail(name,'Una partita pubblicata richiede un PGN');
    if(data.pgn_text && !/\[Event\s+"[^"\n]*"\]/.test(data.pgn_text)) fail(name,'Intestazione Event PGN mancante');
  }
  if(name==='news' && isPublished(data) && (!data.date || !data.body)) fail(name,'Una notizia pubblicata richiede data e testo');
  if(name==='courses' && data.image && !data.image_alt) fail(name,'Inserire la descrizione immagine del corso');
  if(name==='courses' && isPublished(data) && (!data.excerpt || !data.body || !data.image)) fail(name,'Un corso pubblicato richiede descrizione breve, testo completo e immagine');
  if(name==='tournaments' && data.start && data.end && data.end<data.start) fail(name,'Fine precedente all’inizio');
  const pageSelection = (value,at) => {
    if(!value) return;
    if(!/^\s*\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*\s*$/.test(value)) fail(at,'Pagine PDF: usare numeri separati da virgole, per esempio 1,3-5');
    for(const part of value.split(',')) {
      const [first,last=first]=part.trim().split(/\s*-\s*/).map(Number);
      if(first<1 || last<first || last-first>500) fail(at,'Intervallo pagine PDF non valido');
    }
  };
  if(['courses','news','tournaments','games'].includes(name)) for(const [index,pdf] of (data.inline_pdfs || []).entries()) {
    const at=`${name}.inline_pdfs[${index}]`;
    if(Boolean(pdf.file)===Boolean(pdf.document)) fail(at,'Scegliere un Documento esistente oppure caricare un PDF');
    if(pdf.file && !/\.pdf$/i.test(pdf.file)) fail(at,'Il file caricato deve essere un PDF');
    if(pdf.file && !pdf.title) fail(at,'Il PDF caricato direttamente richiede un titolo');
    if(pdf.document && context.records && !/\.pdf$/i.test(context.records.get(pdf.document)?.file || '')) fail(at,'Il Documento scelto deve essere un PDF');
    pageSelection(pdf.pages,`${at}.pages`);
  }
  if(data.cover?.image && !data.cover.alt) fail(name,'Inserire la descrizione della copertina');
  for(const block of data.sections || []) {
    if(block.type==='image_text' && block.image && !block.alt) fail(name,'Inserire la descrizione immagine');
    if(block.type==='image_text' && block.rotating_images) {
      if(block.rotating_images.length!==3) fail(name,'La presentazione fotografica richiede esattamente tre immagini');
      if(block.rotating_images.some(item=>!item.image || !item.alt)) fail(name,'Ogni foto alternata richiede immagine e descrizione accessibile');
    }
    if(block.type==='history' && (!block.chapters?.length || block.chapters.some(chapter=>!chapter.title || !chapter.body || (!!chapter.image !== !!chapter.alt)))) fail(name,'La storia richiede capitoli completi e una descrizione per ogni immagine');
    if(block.type==='table' && block.rows?.some(r=>r.cells?.length!==block.columns?.length)) fail(name,'Tabella con righe di lunghezza diversa dalle intestazioni');
    if(block.type==='video' && (!!block.file===!!block.url)) fail(name,'Indicare una sola sorgente video');
  }
  const roundtrip = parse(stringify(data));
  if(JSON.stringify(roundtrip)!==JSON.stringify(data)) fail(name,'Salvataggio YAML modifica i dati');
  return data;
}
// Page folders are views of content/pages: the build reads every subfolder once, through "pages".
const pageFolderViews = new Set(['pages_club','pages_activities','pages_legal']);
export function collectionFiles(c) {
  if(c.type==='file') return [c.path];
  if(pageFolderViews.has(c.name)) return [];
  const walk = dir => fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry => entry.isDirectory() ? (c.name==='pages' ? walk(`${dir}/${entry.name}`) : []) : entry.name.endsWith('.yaml') ? [`${dir}/${entry.name}`] : []);
  return walk(c.path).sort();
}
export function checkContent() {
  const records = new Map(), entries=[], urls=new Map();
  for(const c of config.content) {
    const files = collectionFiles(c);
    for(const file of files) {
      const data = parse(fs.readFileSync(path.join(root,file),'utf8'));
      records.set(file,data); entries.push({c,file,data});
      if(c.type==='collection') {
        const url=publicUrl(c.name,path.basename(file));
        if(url && urls.has(url)) fail(file,`URL duplicato con ${urls.get(url)}`);
        if(url) urls.set(url,file);
      }
    }
  }
  for(const {c,data} of entries) validateRecord(c.name,data,{records,checkFiles:true});
  const site = parse(fs.readFileSync(path.join(root,'content/settings/site.yaml'),'utf8'));
  if(!site?.name || !site?.url || !site?.timezone || !Array.isArray(site.redirects)) fail('site','Impostazioni tecniche del sito incomplete');
  validateRecord('site',site);
  return entries.length;
}
