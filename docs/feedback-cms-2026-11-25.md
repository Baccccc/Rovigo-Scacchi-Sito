# Feedback CMS: bozza del 25 novembre 2026

Stato attuale: alternativa con Pages CMS ufficiale approvata, nuova pagina Documenti implementata, collaudo browser e CMS in corso. Merge e produzione autorizzati al completamento delle verifiche essenziali. Nessun merge ancora eseguito. Nessun contenuto, media o file esistente eliminato o modificato.

## Alternativa approvata e implementazione aggiornata

La richiesta di cambiare la libreria media SaaS da card a lista è stata sostituita esplicitamente dall'alternativa approvata: raccolta Documenti più leggibile nel CMS e archivio sul sito con ricerca e Copia link. Non è più un requisito bloccante modificare il codice del servizio Pages CMS. Restano nel brief upload diretti, eliminazione nativa e conservazione degli allegati precedenti.

La raccolta Documenti mostra titolo, tipo, nome file e stato, cerca per titolo/file e ordina alfabeticamente. La pagina `/documenti/` del sito contiene titolo, tipo/formato, nome file, eventuale contenuto di provenienza, Scarica il documento e Copia link. Il filtro cerca per titolo, nome file e tipo, ignorando gli accenti. Con JavaScript assente i documenti restano leggibili e scaricabili; i controlli che richiedono JavaScript non vengono mostrati.

Copia link usa l'URL assoluto del file sul dominio del sito, non quello della preview o del CMS. Il successo è annunciato come Link copiato. Se l'API appunti manca o rifiuta l'operazione, compare il link in un campo di testo già selezionato, con istruzione per copiarlo manualmente.

L'archivio e la ricerca del sito includono le schede Documento pubblicate e gli upload diretti in allegati di Notizie/Corsi, PDF incorporati di Notizie/Tornei/Corsi/Partite, blocchi Documenti e Elenco di file di pagine/Home pubblicate. Lo stesso percorso normalizzato appare una sola volta; il titolo della scheda Documento ha precedenza e il nome file è il ripiego. Non vengono create o riscritte schede YAML per gli allegati. File caricati ma non collegati a un contenuto pubblicato non sono inventariati. Bozze, archivi e contenuti `seo.noindex: true` sono esclusi dall'archivio per evitare di aumentarne la reperibilità. Il controllo limita i percorsi alla libreria documenti e agli upload storici, con estensioni consentite; immagini, eseguibili, URL di terzi e traversal sono esclusi.

Verifiche attuali: 27 test superati, build e controllo output superati su 208 pagine; 136 documenti unici nel listato e nell'indice di ricerca. I test sintetici coprono fonti, deduplicazione, stati di pubblicazione, URL con accenti/spazi, titoli mancanti, URL estranei, copia riuscita/negata/API assente e protezione HTML. I controlli del modello verificano 217 file senza modificarli.

Il browser è ora collegato. Catture autentiche del prima su desktop e mobile salvate fuori dal repository in `../.local-analysis/feedback-cms-20261125/`. La scheda Pages CMS è arrivata alla pagina login GitHub: l'accesso richiede l'azione del proprietario, a cui è stato passato il controllo. Non si assume concluso il collaudo finché non è restituito il controllo dopo l'autenticazione. Le sezioni successive descrivono anche l'audit precedente e sono superate da questo aggiornamento dove lo stato è cambiato.

Correzione successiva alla creazione della PR #14: il push ha attivato automaticamente Cloudflare Workers Builds, che ha eseguito `npx wrangler preview` e pubblicato l'anteprima `agent/feedback-cms-ermanno` del Worker `rovigo-scacchi-sito` (ID `c254725d6a424c1a93a46481597956e3`). URL: https://agent-feedback-cms-ermanno-rovigo-scacchi-sito.rovigoscacchi.workers.dev. Il limite nessuna pubblicazione non è stato rispettato da questo effetto del push; l'automazione andava verificata prima. La produzione risulta modificata l'ultima volta il 22/11/2026 alle 17:23:57 UTC, con ultimo deployment alle 17:23:56 UTC. I controlli GitHub della PR sono tutti riusciti. Bac ha poi indicato esplicitamente di mantenere l’anteprima. La PR resta in bozza e il suo aggiornamento può rigenerare la stessa anteprima del branch; non si esegue merge verso main finché restano requisiti incompleti.

## Audit dopo il chiarimento di Bac

L'anteprima resta attiva per indicazione esplicita di Bac. È superata la precedente attesa di conferma per la sua rimozione. Il merge è autorizzato soltanto se tutti i punti risultano soddisfatti e verificati; al momento questa condizione non è raggiunta.

| Richiesta | Esito attuale | Prova disponibile e parte mancante |
| --- | --- | --- |
| Upload diretto in tutti i selettori Documento | Implementato, non provato nel pannello | Schema e rendering coprono Notizie, Tornei, blocchi Documenti e PDF condivisi con Corsi/Partite. Test sulle funzioni originali del form confermano la conservazione dei riferimenti nascosti. Manca upload dal computer, salvataggio e riapertura nel CMS. |
| Eliminazione intuitiva | Configurata, non provata nel pannello | Flag attivi per tutte le raccolte; menu e conferma presenti nel sorgente del prodotto. Eliminazioni simulate solo in memoria. Mancano prova della conferma senza cancellare dati reali e verifica del comportamento dell'account collaboratore. I media condivisi non hanno blocco automatico se ancora usati. |
| Recuperare un URL e inserirlo nell'editor | Indagato, soluzione proposta non verificata dall'inizio alla fine | Sul sito reale `/documenti/` e un suo PDF rispondono HTTP 200, il PDF con tipo `application/pdf`. Il percorso via link Scarica esiste. Mancano copia del link, inserimento, salvataggio e riapertura nell'editor. Nessuna prova di comando nativo Copia URL nel servizio distribuito. |
| Card Documenti in lista | Non soddisfatto per la libreria media; non configurabile dal repository | La raccolta Documenti era già una lista e ne sono migliorati i campi. La libreria media resta a card. La documentazione ufficiale limita `view.layout` alle raccolte; manca inoltre l'osservazione della schermata usata da Ermanno. |

Pipeline verificata via API: il repository `Rovigo-Scacchi-Sito` ha un trigger di produzione limitato a `main`, con `npm run build` e `npx wrangler deploy`. La route `rovigoscacchi.it/*` serve il Worker `rovigo-scacchi-sito`. `/admin` risponde HTTP 302 verso `https://app.pagescms.org/`. Il sito statico e il servizio Pages CMS sono distinti: il merge aggiorna il codice e la configurazione `.pages.yml` su main, ma non modifica l'interfaccia del servizio SaaS.

Blocco attuale: l'inventario degli strumenti restituisce `browsers: []`. Serve una sessione di browser collegata con il pannello Pages CMS raggiungibile sul branch di prova. Non è dimostrato che manchino credenziali: manca prima il collegamento al browser. Per l'upload occorre poter usare un file sintetico su quel branch; per l'eliminazione non si confermerà alcuna rimozione di contenuti reali.

Proposta sul layout: mantenere Pages CMS ufficiale e provare la raccolta Documenti arricchita come alternativa per riconoscere i documenti. Se la richiesta resta la lista nella libreria di tutti i file caricati, occorre una modifica al prodotto Pages CMS; non è ottenibile aggiungendo `layout: list` alla configurazione media. Non sono stati creati nuovi CMS, istanze o account. La scelta non è stata assunta come accettazione di una soluzione equivalente.

## Caricamento degli allegati

Il CMS è Pages CMS ufficiale. Il repository del sito controlla `.pages.yml`, non l'interfaccia del servizio ospitato. Il clone locale del prodotto in `../pages-cms` è una fonte di consultazione; non è il servizio usato dal circolo.

Il vecchio campo `reference` leggeva le schede YAML di `content/documents`; l'upload salva invece file in `public/media/documents`. Un file caricato nella libreria media senza una scheda Documento non può apparire in quel selettore. Questa distinzione è verificata nel codice. La sequenza della prova che aveva dato il problema non è stata riprodotta nel pannello: non attribuire l'episodio a cache, ritardi o filtri senza evidenza.

Nuovi upload diretti configurati in:

- Notizie e Tornei: elenco Allegati da scaricare, con nome da mostrare e campo File.
- Blocchi Documenti scaricabili nelle pagine e nella Home: elenco di file con nome e upload.
- PDF incorporati in Notizie, Tornei, Corsi e Partite: upload PDF diretto; il nuovo file prevale sul vecchio riferimento.

Elenco di file, allegati dei Corsi e campo file della raccolta Documenti avevano già upload nativo e restano disponibili. Non sono emersi altri selettori di schede Documento; i riferimenti a categorie e partite restano coerenti con la loro funzione.

Per evitare una migrazione dei contenuti reali, i riferimenti precedenti restano nello schema come campi nascosti e sono ancora letti dal sito. Il controllo Nascondi gli allegati precedenti permette di sostituirli nel singolo contenuto senza alterare le schede o i file condivisi. Per una sostituzione selettiva si possono nascondere i vecchi allegati e aggiungere quelli da mantenere attraverso il caricamento diretto. Il caricamento diretto non crea automaticamente una scheda nella raccolta Documenti.

## Eliminazione

Raccolte censite: Pagine, Informative, Notizie, Tornei, Corsi, Partite, Documenti, Categorie notizie, Archivio consigli direttivi. Il flag `operations.delete` è attivo per tutte. Foto, PDF, PGN e video sono file nella libreria media e hanno già i controlli nativi.

Il sorgente ufficiale `components/file/file-options.tsx` mostra il comando Delete nel menu dei tre puntini e una conferma con percorso del file prima della chiamata DELETE. È una verifica del sorgente, non del pannello distribuito. Le prove di cancellazione di questa bozza avvengono esclusivamente su Map in memoria; non chiamano API di cancellazione e non eliminano file di fixture.

Comportamento: eliminare una scheda rimuove quella scheda, non i suoi file né i riferimenti negli altri contenuti. Il rendering omette i riferimenti mancanti alle schede e il controllo CMS li segnala. Eliminare un media ancora usato può invece lasciare link o immagini mancanti: la funzione nativa non impedisce l'operazione e questa bozza non dichiara il contrario.

Lo script `scripts/check-usage.mjs` e il workflow in sola lettura cercano i riferimenti alla scheda o ai file di una cartella, anche nei testi e nella galleria automatica. Il rapporto indica schede e campi da sistemare. Non corregge o rimuove nulla; non copre link su siti esterni, CSS o JavaScript. Non è un blocco automatico. Il workflow non è stato avviato su GitHub e non è proposto come funzione per Ermanno: il componente ufficiale `repo-action-buttons.tsx` mostra il link ai risultati solo a utenti con identità GitHub, mentre il rapporto è scritto in `GITHUB_STEP_SUMMARY`. Il pulsante aggiunto nella prima bozza è stato tolto dalla configurazione, per non esporre un controllo dal risultato illeggibile al destinatario. Lo script rimane uno strumento per chi segue tecnicamente il sito.

## Link a documenti nell'editor

Esistono sia la raccolta Documenti sia la libreria PDF e documenti. Nel sorgente locale il menu media offre View on GitHub, Rename e Delete; non compare un comando che copi l'URL pubblico. Il campo File apre GitHub, che non equivale all'indirizzo pubblico scaricabile. L'editor rich-text supporta link, ma l'upload incorporato riguarda immagini.

Percorso più semplice da provare nel servizio attuale: caricare una scheda Documento, pubblicarla quando autorizzato, aprire `/documenti/` sul sito e copiare il collegamento Scarica il documento. Il frontend genera quel link dal campo `file`. In alternativa un allegato diretto appare nel contenuto che lo contiene, con il suo link Scarica. Il campo helper della raccolta Documenti spiega questa strada. La verifica della pubblicazione e del copia/incolla nell'editor resta aperta; qui non è stata eseguita alcuna pubblicazione.

Un percorso pubblico come `/media/documents/nome.pdf` appartiene al sito; il relativo URL assoluto usa il dominio del sito, non il dominio del pannello CMS. Un percorso del PC, un URL GitHub privato o un URL firmato temporaneo non sono sostituti. Un link Drive già esistente può essere inserito come link esterno soltanto se effettivamente accessibile ai destinatari; non è stata scelta, attivata o verificata alcuna integrazione Drive.

## Lista Documenti e limite della libreria media

La raccolta Documenti usava già la lista standard. La bozza rende esplicito `layout: list`, aggiunge tipo e nome del file, consente la ricerca anche per file e ordina per titolo. Non è un passaggio da card a lista della libreria media.

La libreria media usa card nel componente ufficiale `components/media/media-view.tsx`, con classe `truncate` sul nome. Questo verifica che il codice può troncare i nomi, non che fosse la causa osservata nella prova. La configurazione media non espone un'opzione di vista a lista. Cambiare il layout della libreria richiede un intervento nel prodotto Pages CMS o un'istanza personalizzata: nessuno dei due è stato implementato o pubblicato. La scelta è stata posta nella chat.

Fonti ufficiali: [configurazione dei media](https://pagescms.org/docs/configuration/media/), [configurazione dei contenuti](https://pagescms.org/docs/configuration/content/), sorgente locale versione 2.1.8 commit `6f4e860`. La versione del servizio ospitato non è stata identificata.

## Prove e limiti

- `npm test`: 23 test superati, inclusi caricamenti senza scheda Documento, salvataggio dei riferimenti precedenti, svuotamento upload, sostituzione PDF, riferimenti dopo eliminazione simulata, controllo utilizzi e funzioni originali di inizializzazione/pulizia dello stato del form.
- `npm run build`: schema ufficiale valido, 217 file contenuto verificati, 208 pagine generate; link interni, metadati, sitemap e redirect verificati.
- `git diff --check`: nessun errore.
- Nessuna modifica ai percorsi `content/` o `public/`.

Screenshot prima/dopo, prove desktop/mobile, upload tramite UI e conferma di eliminazione nel CMS funzionante mancano. Gli strumenti non rilevano browser disponibili; l'apertura del pannello nella chat in background è rimasta accodata. Il clone CMS non ha dipendenze, PostgreSQL o GitHub App configurati. Non sono stati avviati altri servizi con credenziali improvvisate e non sono state prodotte schermate ricostruite.

Prima di segnare finito: collegare il browser, verificare la versione del servizio, predisporre storage mock senza scritture ai contenuti reali, catturare prima/dopo autentici di upload, eliminazione e Documenti su desktop e mobile, verificare l'azione utilizzi, provare il link scaricabile nell'editor e risolvere la scelta sul layout media. La bozza resta da collaudare.
