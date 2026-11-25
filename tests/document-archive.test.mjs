import test from 'node:test';
import assert from 'node:assert/strict';
import { collectDocumentArchive } from '../scripts/document-archive.mjs';
import { documentArchiveView } from '../scripts/build-site.mjs';
import { matchesDocumentQuery, copyDocumentLink } from '../src/documents.js';

const context = () => ({settings:{site:{url:'https://rovigoscacchi.it'},home:{status:'draft'}},collections:{documents:[],news:[],pages:[],courses:[],tournaments:[],games:[]},records:new Map()});
const published = values => ({title:'Contenuto',status:'published',_url:'/contenuto/',...values});

test('L’archivio include gli allegati pubblicati nei diversi editor, una sola volta per file', () => {
  const data = context();
  const file='/media/documents/bando.pdf';
  const doc=published({title:'Bando ufficiale',file,kind:'bando'});
  data.collections.documents.push(doc);
  data.records.set('content/documents/bando.yaml',doc);
  data.collections.news.push(published({attachments:[{title:'Titolo alternativo',file}]}));
  data.collections.courses.push(published({attachments:[{title:'Locandina',file:'/media/documents/corso.pdf'}]}));
  data.collections.tournaments.push(published({inline_pdfs:[{title:'Classifica',file:'/media/documents/classifica.pdf'}]}));
  data.collections.games.push(published({inline_pdfs:[{document:'content/documents/bando.yaml'}]}));
  data.collections.pages.push(published({sections:[{type:'documents',files:[{title:'Statuto',file:'/media/documents/statuto.pdf'}]},{type:'file_list',files:[{label:'Regolamento',file:'/media/documents/regolamento.docx'}]}]}));
  data.settings.home=published({sections:[{type:'file_list',files:[{label:'Orari',file:'/media/documents/orari.txt'}]}]});
  const result=collectDocumentArchive(data);
  assert.equal(result.length,6);
  assert.equal(result.filter(item=>item.file===file).length,1);
  assert.equal(result.find(item=>item.file===file).title,'Bando ufficiale');
  assert.deepEqual(result.map(item=>item.title),['Bando ufficiale','Classifica','Locandina','Orari','Regolamento','Statuto']);
});

test('Bozze, archivi, noindex e file non collegati non entrano nell’archivio', () => {
  const data=context();
  for(const status of ['draft','archived',undefined]) {
    data.collections.documents.push({title:'Riservato',status,file:'/media/documents/riservato.pdf'});
    data.collections.news.push({status,attachments:[{title:'Segreto',file:'/media/documents/segreto.pdf'}]});
  }
  const hidden=published({file:'/media/documents/nascosto.pdf',seo:{noindex:true}});
  data.collections.documents.push(hidden);
  data.records.set('content/documents/nascosto.yaml',hidden);
  data.collections.news.push(published({documents:['content/documents/nascosto.yaml']}));
  data.collections.courses.push(published({seo:{noindex:true},attachments:[{title:'Non indicizzato',file:'/media/documents/noindex.pdf'}]}));
  assert.deepEqual(collectDocumentArchive(data),[]);
});

test('URL pubblici normalizzati, nomi leggibili, filtro accenti e rifiuto di file estranei', () => {
  const data=context();
  data.collections.news.push(published({attachments:[
    {file:'/media/documents/Città 2026.pdf'},
    {file:'https://rovigoscacchi.it/media/documents/Citt%C3%A0%202026.pdf'},
    {file:'/media/images/foto.jpg'},
    {file:'https://github.com/privato/file.pdf'},
    {file:'//altro.example/media/documents/a.pdf'},
    {file:'/media/documents/%2e%2e/segreto.pdf'},
    {file:'/media/documents/programmi.exe'}
  ]}));
  const result=collectDocumentArchive(data);
  assert.equal(result.length,1);
  assert.equal(result[0].title,'Città 2026.pdf');
  assert.equal(result[0].url,'https://rovigoscacchi.it/media/documents/Citt%C3%A0%202026.pdf');
  assert.equal(matchesDocumentQuery(`${result[0].title} ${result[0].filename}`,'citta 2026'),true);
  assert.equal(matchesDocumentQuery(result[0].title,'non esiste'),false);
});

test('La copia usa l’URL del file; API assente o negata richiede la selezione manuale', async () => {
  const url='https://rovigoscacchi.it/media/documents/prova.pdf';
  const copied=[];
  assert.equal(await copyDocumentLink(url,{writeText:async text=>copied.push(text)}),true);
  assert.deepEqual(copied,[url]);
  assert.equal(await copyDocumentLink(url,undefined),false);
  assert.equal(await copyDocumentLink(url,{writeText:async()=>{throw Error('NotAllowedError');}}),false);
  const data=context();
  data.collections.news.push(published({attachments:[{title:'Prova <script>',file:'/media/documents/prova.pdf'}]}));
  const html=documentArchiveView(collectDocumentArchive(data));
  assert.match(html,/Copia link/);
  assert.match(html,/readonly value="https:\/\/rovigoscacchi.it\/media\/documents\/prova.pdf"/);
  assert.match(html,/Prova &lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/);
  assert.match(html,/data-copy-status role="status"/);
});
