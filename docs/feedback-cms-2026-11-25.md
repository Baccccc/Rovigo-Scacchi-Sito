# Feedback CMS: bozza del 25 novembre 2026

Stato: implementazione proposta, verifiche sul codice completate, collaudo nel pannello e decisione sul layout della libreria media ancora aperti. Nessun merge o deploy. Nessun contenuto, media o file esistente eliminato o modificato.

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

È proposta l'azione Verifica utilizzi prima di eliminare, con workflow in sola lettura: per Documenti, Partite, Categorie e Archivio cerca i riferimenti alla scheda; nella libreria media verifica i file della cartella corrente. Legge anche i link nei testi e considera la galleria automatica. Il rapporto indica schede e campi da sistemare. Non corregge o rimuove nulla; non copre link su siti esterni, CSS o JavaScript. È un aiuto prima della conferma nativa, non un blocco automatico. Il workflow non è stato avviato su GitHub e sarà utilizzabile dal CMS solo dopo l'integrazione del file sul branch predefinito.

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
