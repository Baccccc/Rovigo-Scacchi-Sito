import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, stringify } from 'yaml';
import { config, validateRecord, warnings } from '../scripts/cms-contract.mjs';
import { contentDocuments, contentPdfs } from '../scripts/build-site.mjs';
import { findContentUsages, usageReport } from '../scripts/check-usage.mjs';
import fs from 'node:fs';
import ts from 'typescript';

const document = 'content/documents/regolamento.yaml';
const file = '/media/documents/regolamento.pdf';
const records = new Map([[document, {title:'Regolamento precedente', status:'published', file}]]);
const newFile = '/media/documents/bando-nuovo.pdf';

test('Lo stato del form nativo conserva i riferimenti nascosti e rimuove gli upload svuotati', () => {
  const source = fs.readFileSync(new URL('../vendor/pages-cms/form-state.ts',import.meta.url),'utf8');
  const js = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
  // Actual upstream helpers; existing values/list defaults do not use the field registry.
  const {initializeState,sanitizeObject} = new Function('defaultValues',js+';return {initializeState,sanitizeObject};')({});
  for(const collection of ['news','tournaments','pages']) {
    const fields = config.content.find(item=>item.name===collection).fields;
    const data = collection === 'pages'
      ? {title:'Prova',status:'draft',sections:[{type:'documents',documents:[document],files:[{title:'Nuovo',file:newFile}]}]}
      : {title:'Prova',status:'draft',documents:[document],attachments:[{title:'Nuovo',file:newFile}],inline_pdfs:[{document}]};
    const initialized = initializeState(fields,sanitizeObject(data));
    const value = collection === 'pages' ? initialized.sections[0] : initialized;
    assert.deepEqual(value.documents,[document]);
    if(collection !== 'pages') assert.equal(value.inline_pdfs[0].document,document);
    value[collection === 'pages' ? 'files' : 'attachments'] = [];
    const saved = sanitizeObject(initialized);
    const savedValue = collection === 'pages' ? saved.sections[0] : saved;
    assert.deepEqual(savedValue.documents,[document]);
    assert.equal(savedValue[collection === 'pages' ? 'files' : 'attachments'],undefined);
  }
});

test('Un allegato appena caricato non richiede una scheda Documento e conserva i riferimenti precedenti', () => {
  for (const collection of ['news','tournaments']) {
    const data = {title:'Prova', status:'draft', documents:[document], attachments:[{title:'Bando nuovo',file:newFile}], ...(collection === 'tournaments' ? {category:'elo'} : {})};
    const saved = parse(stringify(validateRecord(collection, data, {records})));
    assert.deepEqual(saved.documents, [document]);
    assert.match(contentDocuments(saved, {records}), /Regolamento precedente/);
    const hidden = validateRecord(collection, {...saved,hide_previous_documents:true});
    assert.doesNotMatch(contentDocuments(hidden,{records}), /regolamento.pdf/);
    assert.deepEqual(hidden.documents,[document]);
    assert.match(contentDocuments(saved, {records}), /bando-nuovo.pdf/);
    // Clearing the upload list cannot restore an old upload with merge:false.
    saved.attachments = [];
    assert.doesNotMatch(contentDocuments(parse(stringify(saved)), {records}), /bando-nuovo/);
    assert.match(contentDocuments(saved, {records}), /Regolamento precedente/);
  }
  validateRecord('pages', {title:'Pagina',status:'draft',sections:[{type:'documents',documents:[document],files:[{title:'Bando nuovo',file:newFile}]}]});
  assert.match(contentDocuments({files:[{title:'Bando nuovo',file:newFile}]},{records:new Map()}), /bando-nuovo.pdf/);
});

test('Simulazione in memoria: eliminare una scheda non elimina file o altri contenuti', () => {
  const news = {title:'Prova',status:'draft',documents:[document],attachments:[{title:'Nuovo',file:newFile}]};
  const storage = new Map(records);
  storage.set('content/news/prova.yaml', news);
  assert.equal(findContentUsages(document, storage).length, 1);
  // Mock storage only; no filesystem or API deletion.
  const after = new Map([...storage].filter(([key]) => key !== document));
  warnings.length = 0;
  validateRecord('news', news, {records:after});
  assert.ok(warnings.some(message => message.includes('non esiste')));
  assert.equal(after.get('content/news/prova.yaml'), news);
  assert.doesNotMatch(contentDocuments(news,{records:after}), /regolamento.pdf/);
  assert.match(contentDocuments(news,{records:after}), /bando-nuovo.pdf/);
  assert.equal(records.get(document).file, file);
});

test('Un PDF caricato sostituisce quello precedente anche se il vecchio riferimento è conservato', () => {
  const data = {title:'Prova', status:'draft',inline_pdfs:[{document,title:'Nuovo PDF',file:newFile}]};
  warnings.length = 0;
  validateRecord('news', data, {records:new Map()});
  assert.ok(!warnings.some(message => /Documento scelto|oppure/.test(message)));
  assert.match(contentPdfs(data,{records}), /bando-nuovo.pdf/);
  assert.doesNotMatch(contentPdfs(data,{records}), /regolamento.pdf/);
});

test('Il controllo utilizzi trova riferimenti, link nel testo e fotografie automatiche senza falsi prefissi', () => {
  const data = new Map([
    ['content/news/a.yaml', {body:`[Apri](https://rovigoscacchi.it${file}#page=2)`, documents:[document]}],
    ['content/news/b.yaml', {attachments:[{file}],body:'/media/documents/regolamento.pdf-extra'}],
    [document, {file}]
  ]);
  assert.equal(findContentUsages('public'+file,data).length,3);
  assert.equal(findContentUsages(document,data).length,1);
  assert.ok(findContentUsages('public/media/images/galleria/foto.jpg',data).some(use=>use.source.includes('automatica')));
  assert.match(usageReport('public'+file,data), /non modifica o elimina nulla/);
  assert.throws(()=>findContentUsages('public/media/../../segreto',data), /percorso/);
});

test('Nessun selettore di schede Documento è disponibile per i nuovi allegati', () => {
  const visit = fields => {
    for(const field of fields || []) {
      if(field.type === 'reference' && field.options?.collection === 'documents') assert.equal(field.hidden,true);
      visit(field.fields);
      for(const block of field.blocks || []) visit(block.fields);
    }
  };
  for(const collection of config.content) visit(collection.fields);
});
