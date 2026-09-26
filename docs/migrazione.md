# Contratto per la prossima fase

## Importazione

Fonte: backup Hostinger analizzato il 26 settembre 2026. Il rapporto completo resta nella cartella superiore, fuori dal repository del sito.

| Origine WordPress | Destinazione |
| --- | --- |
| Articoli pubblicati | `content/news/<slug>.yaml` |
| Pagine ordinarie | `content/pages/<slug>.yaml` |
| Home | `content/settings/home.yaml` |
| Footer e menu | `content/settings/navigation.yaml` |
| Dati del circolo | `content/settings/club.yaml` |
| Portfolio con partite | `content/games/<slug>.yaml` |
| Righe TablePress | `content/tournaments/<slug>.yaml` |
| PDF e documenti utili | File pubblici e schede `content/documents/` |
| Allegati immagine | `public/wp-content/uploads/<anno>/<mese>/...` |
| Widget Elementor | Blocchi `sections` leggibili nel CMS |

Conservare ID e URL originali in `legacy`. Non usare la copia Wayback come fonte principale. Non eseguire SQL o PHP del backup: leggere e convertire con strumenti locali.

## Fedeltà dei contenuti

- 31 articoli, 29 pagine WordPress, 6 partite e 9 righe di tornei da riconciliare singolarmente. Il numero di pagine finali sarà diverso: home/footer sono impostazioni, confronto prodotti e wishlist sono residui da riesaminare.
- Cinque partite usano un allegato PGN; una ha il PGN nel blocco Gutenberg. Sono presenti anche file PGN non collegati: non creare duplicati automaticamente.
- Tutte le sei scacchiere del backup hanno orientamento invertito: importare `orientation: black`.
- Conservare commenti, varianti, risultato e link. Provare avanti/indietro, inizio/fine, orientamento e più partite se un PGN ne contiene diverse.
- Nei tornei mantenere separati bandi e classifiche attraverso `documents.kind`. Il testo storico delle date va in `date_label` quando la data ISO è incerta. Non inventare giorni o mesi.
- Il rendering Markdown deve mantenere titoli, elenchi, link, grassetto, immagini e didascalie; il rich text ospitato va verificato con salvataggio e riapertura prima di convertire l'intero archivio.
- Privacy e cookie hanno corpi vuoti nel database: verificare contenuto prodotto dal plugin prima di considerarli migrati. Non inventare testi legali.
- Convertire eventuali mappe incorporate in una sezione contatti configurabile; il modello iniziale espone un link mappa. Un eventuale embed richiede un campo specifico e una verifica del comportamento.

## URL

Pagine e notizie conservano `/<slug>/`. Home usa `/`. `blog` rimane una pagina con elenco automatico notizie. Il modello iniziale usa `/partite/<slug>/`, `/tornei/<slug>/` e `/documenti/<slug>/` per le rispettive schede.

Prima di adottare queste rotte per le partite verificare la base effettiva del portfolio Xtra nel backup e predisporre redirect per ogni URL differente. I permalink del portfolio non sono ancora verificati a runtime. Conservare anche parent/figli delle pagine e vecchi slug tramite manifest e redirect; il solo slug non prova il vecchio URL.

Verificare collisioni di slug tra pagine e articoli, URL degli allegati, menu, ancore e collegamenti interni. Cambiare titolo non deve rinominare il file. I redirect di `settings/site.yaml` dovranno essere trasformati in `_redirects` dal futuro generatore, con validazione di cicli e destinazioni.

## Frontend e Cloudflare

La scelta del generatore resta aperta. Il modello YAML è utilizzabile, per esempio, da Astro o Eleventy. La build futura dovrà:

1. Validare schema, riferimenti e media tramite `npm run check:cms` prima di generare pagine.
2. Creare automaticamente rotte e liste dalle raccolte; escludere bozze e archivi.
3. Renderizzare tutti i 14 tipi di blocco, comprese le liste automatiche, leggendo i dati del CMS.
4. Applicare colori, menu, SEO, testi alternativi, sitemap e redirect dal modello.
5. Convertire Markdown con escaping/sanitizzazione e impedire HTML eseguibile negli input editoriali.
6. Verificare il sito nel browser: un nuovo articolo o torneo deve apparire senza modificare codice.
7. Collegare GitHub a Cloudflare solo quando esiste una build funzionante. Output suggerito `dist`, da confermare con il generatore scelto. Nessuna impostazione di deploy è stata applicata.

Il backup ha 4.764 file negli uploads, circa 852 MB, senza singoli file oltre 25 MiB. Il limite attuale Cloudflare Pages Free è 20.000 file nel sito generato e 25 MiB per file; il controllo finale va fatto su `dist`, non sull'intero backup. [Limiti ufficiali](https://developers.cloudflare.com/pages/platform/limits/).

## Criterio di consegna

La migrazione è conclusa solo dopo riconciliazione dei contenuti, controllo degli URL e prova nel pannello ospitato: creare una notizia, aggiungere un torneo e caricare un PGN; poi verificare il risultato nella preview del sito. Questa preparazione non certifica ancora quei flussi.
