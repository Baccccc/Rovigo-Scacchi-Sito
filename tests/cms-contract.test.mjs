import test from 'node:test';
import assert from 'node:assert/strict';
import { parse,stringify } from 'yaml';
import { config,validateRecord,publicUrl,isPublished,warnings } from '../scripts/cms-contract.mjs';
// Editorial problems that Pages CMS cannot catch at save time only warn: they never block the deploy.
const warns=(fn,pattern)=>{ warnings.length=0; assert.doesNotThrow(fn); assert.ok(warnings.some(w=>pattern.test(w)),`Avviso atteso: ${pattern}`); };
import { contentPdfs, galleryPhotos, courseCard, courseAttachments, fileItem } from '../scripts/build-site.mjs';
const news={title:'Notizia di prova',status:'published',date:'2026-09-26',body:'## Titolo\n\nTesto **editabile**, è così.\n\n- Una voce\n- Due voci'};
test('Salvataggio completo: i campi svuotati non devono riapparire con il merge',()=>{
  // Regression observed on the hosted CMS: empty pgn_text was omitted and merge restored it.
  assert.equal(config.settings.content.merge,false);
});
test('Le etichette delle sezioni e dei capitoli non mostrano oggetti grezzi nel CMS',()=>{
  const sections=config.content.find(item=>item.name==='home').fields.find(field=>field.name==='sections');
  const history=sections.blocks.find(block=>block.name==='history');
  assert.equal(sections.list.collapsible.summary,'{index}. {heading}');
  assert.equal(history.fields.find(field=>field.name==='chapters').list.collapsible.summary,'{index}. {title}');
});
test('Nuovo articolo, modifica titolo, salvataggio: URL stabile senza codice',()=>{
  const filename='torneo-di-prova.yaml';
  const saved=parse(stringify(validateRecord('news',news)));
  saved.title='Titolo aggiornato';saved.body+='\n\nNuovo paragrafo.';
  validateRecord('news',parse(stringify(saved)));
  assert.equal(publicUrl('news',filename),'/torneo-di-prova/');
  assert.equal(saved.date,'2026-09-26');
});
test('Un campo AI senza editor viene rifiutato',()=>assert.throws(()=>validateRecord('news',{...news,hardcodedBanner:'hidden'}),/senza editor/));
test('Bozze e archivi esclusi dalla pubblicazione',()=>{
  for(const status of ['draft','archived',undefined]) assert.equal(isPublished({status}),false);
  assert.equal(isPublished(news),true);
});
test('Un corso ha URL stabile, card sintetica e allegati separati dal testo completo',()=>{
  const course={title:'Scacchi per principianti',status:'published',excerpt:'Regole e prime partite.',body:'Testo lungo del corso.',when:'Venerdì alle 18:30',where:'Sala civica',image:'/media/images/2026/foto.jpg',image_alt:'Giocatori alla scacchiera',attachments:[{title:'Locandina',file:'/media/documents/2026/locandina.pdf'}],_url:'/corsi/principianti/'};
  const {_url,...editableCourse}=course;
  validateRecord('courses',editableCourse);
  assert.equal(publicUrl('courses','principianti.yaml'),course._url);
  const card=courseCard(course);
  assert.match(card,/Regole e prime partite/);
  assert.match(card,/Venerdì alle 18:30/);
  assert.match(card,/Sala civica/);
  assert.match(card,/href="\/corsi\/principianti\/"/);
  assert.doesNotMatch(card,/Testo lungo del corso|locandina.pdf/);
  assert.match(courseAttachments(course),/locandina.pdf/);
  assert.doesNotThrow(()=>validateRecord('courses',{...editableCourse,image:undefined}));
});
test('PGN da file e PGN incollato; rifiuta ambiguità e partite vuote pubblicate',()=>{
  const game={title:'Partita prova',status:'published',pgn_text:'[Event "Prova"]\n\n1. e4 e5 2. Nf3 *'};
  validateRecord('games',game);
  validateRecord('games',{title:game.title,status:'published',pgn_file:'/media/pgn/2026/prova.pgn'});
  warns(()=>validateRecord('games',{...game,pgn_file:'/media/pgn/2026/prova.pgn'}),/non entrambi/);
  warns(()=>validateRecord('games',{title:game.title,status:'published'}),/richiede un PGN/);
});
test('Blocchi riordinabili con dati conservati; blocchi ignoti rifiutati',()=>{
  const sections=[{type:'text',heading:'Una sezione',body:'Contenuto modificabile'},{type:'gallery',images:[{image:'/media/images/2026/foto.jpg',alt:'Scacchiera',added_on:'2026-10-15'}]}];
  const page={title:'Pagina prova',status:'draft',sections};
  validateRecord('pages',page);page.sections.reverse();
  assert.deepEqual(parse(stringify(page)).sections,page.sections);
  assert.throws(()=>validateRecord('pages',{...page,sections:[{type:'custom_html',code:'<p>X</p>'}]}),/sconosciuto/);
});
test('La mappa resta editabile nel CMS e accetta solo un URL embed Google Maps',()=>{
  const embed='https://maps.google.com/maps?q=Piazza%20XX%20Settembre%203%2C%20Rovigo&output=embed';
  validateRecord('club',{name:'Circolo di prova',map_embed_url:embed,administrative_map_embed_url:embed});
  validateRecord('pages',{title:'Orari',status:'published',sections:[{type:'contact',show_map_link:true,map_location:'administrative',hours_intro:'Il gioco libero si svolge in sede.'}]});
  validateRecord('home',{title:'Home',status:'published',sections:[{type:'map',heading:'Dove giochiamo',map_location:'administrative'}]});
  assert.throws(()=>validateRecord('club',{name:'Circolo di prova',map_embed_url:'https://example.com/maps?output=embed'}),/Formato non valido|Google Maps/);
  assert.throws(()=>validateRecord('club',{name:'Circolo di prova',map_embed_url:embed,administrative_map_embed_url:'https://example.com/maps?output=embed'}),/Formato non valido|Google Maps/);
});
test('La galleria mostra tutte le foto della cartella Immagini > galleria, dalla più recente',()=>{
  const photos=galleryPhotos({});
  assert.ok(photos.length>0);
  assert.ok(photos.every(photo=>photo.image.startsWith('/media/images/galleria/')));
  const dates=photos.map(photo=>photo.added_on);
  assert.deepEqual(dates,[...dates].sort().reverse());
  assert.throws(()=>validateRecord('pages',{title:'Galleria',status:'published',sections:[{type:'gallery',images:[{image:'/media/images/nuova.jpg',alt:'Foto'}]}]}),/added_on/);
});
test('Riferimenti mancanti o bozze collegate non pubblicabili',()=>{
  const file='content/games/prova.yaml';
  warns(()=>validateRecord('news',{...news,games:[file]},{records:new Map()}),/non esiste/);
  warns(()=>validateRecord('news',{...news,games:[file]},{records:new Map([[file,{status:'draft'}]])}),/bozza/);
});
test('URL pericolosi, traversal media e HTML WordPress rifiutati',()=>{
  assert.throws(()=>validateRecord('site',{url:'javascript:alert(1)'}),/URL/);
  assert.throws(()=>validateRecord('games',{title:'Prova',status:'draft',pgn_file:'/media/pgn/../../../../secret.pgn'}),/fuori/);
  warns(()=>validateRecord('news',{...news,body:'[table id=2 /]'}),/shortcode/);
});
test('Campi obbligatori, date, tipi e copertine verificati',()=>{
  assert.throws(()=>validateRecord('news',{...news,title:''}),/obbligatorio/);
  assert.throws(()=>validateRecord('news',{...news,date:'2026-02-30'}),/Data/);
  assert.doesNotThrow(()=>validateRecord('news',{...news,cover:{image:'/media/images/2026/foto.jpg'}}));
  assert.throws(()=>validateRecord('pages',{title:'P',status:'draft',sections:[{type:'news_list',limit:0}]}),/intervallo/);
});
test('PDF dei tornei: tutte le pagine o una selezione modificabile dal CMS',()=>{
  const file='/media/documents/2026/classifica.pdf';
  const document='content/documents/classifica.yaml';
  const records=new Map([[document,{title:'Classifica finale',status:'published',file}]]);
  const tournament={title:'Torneo prova',status:'draft',category:'elo',inline_pdfs:[{document,pages:'1,3-5'}]};
  for(const collection of ['courses','news','tournaments','games']) {
    const field=config.content.find(item=>item.name===collection).fields.find(item=>item.name==='inline_pdfs');
    assert.equal(field.type,'object');
    assert.ok(field.list);
  }
  assert.equal(config.content.find(item=>item.name==='documents').fields.some(item=>item.name==='show_pdf_inline'),false);
  assert.equal(contentPdfs({title:'Torneo senza PDF'}, {records}), '');
  const html=contentPdfs(tournament,{records});
  assert.match(html,/data-pdf-pages="1,3-5"/);
  assert.match(html,/classifica\.pdf/);
  assert.match(html,/Classifica finale/);
  validateRecord('tournaments',tournament);
  validateRecord('tournaments',tournament,{records});
  validateRecord('tournaments',{...tournament,inline_pdfs:[{title:'Classifica finale',file}]});
  assert.deepEqual(parse(stringify(tournament)).inline_pdfs,tournament.inline_pdfs);
  warns(()=>validateRecord('tournaments',{...tournament,inline_pdfs:[{document,pages:'0,2'}]}),/Intervallo/);
  warns(()=>validateRecord('tournaments',{...tournament,inline_pdfs:[{document,pages:'5-3'}]}),/Intervallo/);
  assert.doesNotThrow(()=>validateRecord('tournaments',{...tournament,inline_pdfs:[{title:'Classifica',document,file}]}));
  warns(()=>validateRecord('tournaments',{...tournament,inline_pdfs:[{file}]}),/titolo/);
  assert.throws(()=>validateRecord('tournaments',{...tournament,inline_pdfs:[{title:'Classifica',file:'/media/documents/2026/classifica.jpg'}]}),/Estensione non consentita|PDF/);
  warns(()=>validateRecord('tournaments',tournament,{records:new Map([[document,{title:'Testo',status:'published',file:'/media/documents/2026/testo.doc'}]])}),/deve essere un PDF/);
});
test('Nome file stabile; collisioni di pagine e articoli visibili nello stesso spazio URL',()=>{
  assert.equal(publicUrl('pages','esempio.yaml'),publicUrl('news','esempio.yaml'));
  warns(()=>assert.equal(publicUrl('pages','home.yaml'),'/home-pagina/'),/riservato/);
  for(const name of ['pages','pages_legal']) { const c=config.content.find(entry=>entry.name===name); assert.equal(c.operations.rename,true); assert.equal(c.operations.delete,true); }
  assert.equal(config.content.find(entry=>entry.name==='courses').operations.delete,true);
});
test('I link controllati dal CMS al salvataggio accettano anche un campo vuoto',()=>{
  const patterns=[];
  const walk=fields=>{ for(const f of fields||[]) { if(f.pattern && /(^url|map_url|map_embed_url)$/.test(f.name)) patterns.push(f); walk(f.fields); for(const b of f.blocks||[]) walk(b.fields); } };
  for(const c of config.content) walk(c.fields);
  assert.ok(patterns.length>0);
  for(const f of patterns) { const re=new RegExp(f.pattern.regex); assert.ok(re.test(''),f.name); assert.ok(f.pattern.message,f.name); }
  const url=patterns.find(f=>f.name==='url'); const re=new RegExp(url.pattern.regex);
  for(const ok of ['/tornei/','https://example.com','mailto:a@b.it','tel:+390425','#mappa']) assert.ok(re.test(ok),ok);
  for(const ko of ['javascript:alert(1)','//evil.com','http://x.it','www.sito.it']) assert.ok(!re.test(ko),ko);
});
test('Elenco di file: il sito mostra il testo scelto, mai il nome del file',()=>{
  const page={title:'Prova',status:'published',sections:[{type:'file_list',heading:'Anno 2025',files:[{label:'Regolamento 2025',file:'/media/documents/REGOLAMENTO-2025-v2.pdf',note:'Aggiornato',highlight:true}]}]};
  assert.doesNotThrow(()=>validateRecord('pages',page));
  assert.throws(()=>validateRecord('pages',{...page,sections:[{type:'file_list',files:[{file:'/media/documents/a.pdf'}]}]}),/obbligatorio/);
  assert.throws(()=>validateRecord('pages',{...page,sections:[{type:'file_list',files:[{label:'Foto',file:'/media/images/a.jpg'}]}]}),/libreria media/);
  const html=fileItem(page.sections[0].files[0]);
  assert.match(html,/>Regolamento 2025<\/a>/);
  assert.match(html,/>PDF</);
  assert.match(html,/is-highlighted/);
  assert.doesNotMatch(html,/>REGOLAMENTO-2025-v2/);
});
