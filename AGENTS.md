# Rovigo Scacchi: contratto per AI e sviluppatori

Il proprietario vuole creare e modificare contenuti dal servizio ufficiale Pages CMS.
La configurazione `.pages.yml` è la fonte del modello dei contenuti.

## Regole per ogni modifica futura

1. Testi, immagini, link, menu, orari, documenti, articoli e partite devono avere campi nel CMS. Vietato inserirli soltanto nei componenti del frontend.
2. Una nuova funzione editoriale richiede insieme: campo/sezione nel CMS, caricamento dati, rendering, validazione e prova di creazione/modifica dal pannello. Non consegnare campi che il sito ignora o contenuti senza editor.
3. Le pagine elenco leggono tutte le voci della raccolta. Aggiungere un articolo, torneo, documento o partita non deve richiedere nuovi import, rotte o modifiche al codice.
4. Le sezioni delle pagine sono blocchi standard di Pages CMS. Aggiungere e riordinare blocchi non deve richiedere HTML, PHP, JSX, MDX o shortcode al cliente.
5. Gli URL derivano dai nomi file. Modificare il titolo non modifica l'URL. Prima di cambiare un percorso predisporre e verificare un redirect. Controllare collisioni tra pagine e notizie.
6. Il frontend deve usare `isPublished` e `validateRecord` (o adapter equivalenti verificati) ed escludere bozze e archivi. Un salvataggio riuscito in Pages CMS non deve mai bloccare il deploy: ogni regola obbligatoria va messa nel CMS (`required`, `pattern` con `message`, `list.min/max`), così il CMS la segnala al salvataggio. Le regole che il CMS non può controllare (condizioni tra più campi, riferimenti, file mancanti) producono solo un avviso nel log e il sito usa un comportamento di riserva. Le descrizioni delle immagini sono facoltative. Il controllo bloccante resta solo per errori tecnici (campi senza editor, tipi, percorsi fuori dal repository).
7. Il salvataggio CMS usa `merge: false`, quindi tutti i dati da conservare devono essere definiti nello schema. L'AI non deve introdurre campi senza editor: il controllo locale li rifiuta. Dopo modifiche al modello verificare anche svuotamento dei campi e conservazione dei metadati necessari.
8. PGN: supportare file oppure testo, commenti e varianti. Niente motore richiesto. Il controllo attuale verifica sorgente e intestazione, non la legalità delle mosse: la migrazione dovrà provarle nel visualizzatore reale.
9. Non cancellare file o cartelle senza conferma esplicita di Bac immediatamente precedente e con i percorsi esatti. Il feedback del 25/11/2026 richiede l’eliminazione nel CMS anche per notizie, tornei, partite e documenti, con conferma nativa. La cancellazione di una scheda non elimina i suoi file né modifica i contenuti che la citano: i riferimenti mancanti vengono segnalati e omessi dal rendering. Prima di eliminare media condivisi verificare gli utilizzi; la libreria standard non blocca i file ancora in uso. Non eseguire cancellazioni di prova su dati reali.
10. Backup e analisi locali restano fuori dal repository del sito. Non copiare SQL, wp-config, utenti, ordini, credenziali, cache, plugin o log nel sito pubblico.

## Stato e verifica

Correzione di Bac del 25/11/2026: il sito mantiene ricerca e download Documenti, senza pulsanti Copia link. La richiesta di lista riguarda la libreria media del CMS, etichettata Tutti i documenti. Il servizio ufficiale non espone vista lista o ricerca configurabili per questa libreria; la raccolta Schede Documenti è invece una lista ricercabile delle sole schede, non di tutti gli upload. Non confondere questi due accessi. `scripts/document-archive.mjs` comprende gli allegati dei soli contenuti pubblicati e deduplica per percorso; esclude bozze, archivi, noindex e file non collegati. Non trasformare l’archivio in un inventario di tutto lo storage. Merge/deploy autorizzati dopo le verifiche essenziali.

Collaudo del 25/11/2026 nel servizio ufficiale: upload TXT/PDF, salvataggio e riapertura, link nell’editor, ricerca Documenti e conferma Delete annullata. Fixture e file restano sul solo ramo `prova/cms-ermanno-20261125`, da non unire in produzione. Eliminazione configurata per tutte le raccolte; foto e file nella libreria nativa. Nessuna cancellazione reale eseguita. Leggere `docs/feedback-cms-2026-11-25.md` per prove e limiti.

CMS collegato a `Baccccc/Rovigo-Scacchi-Sito`, ramo `main`. Creazione/modifica notizia, riordino blocchi, PGN incollato, upload PGN e svuotamento del campo testuale verificati nel pannello reale. Le tre prove sono archiviate. I primi upload immagini/PDF vanno verificati durante la migrazione.
Frontend e migrazione non ancora eseguiti. Non pubblicare una nuova homepage vuota. Eseguire `npm run check:cms` e `npm test`; dopo la migrazione provare anche l'anteprima del sito. I test YAML non sono una prova del frontend.

## Nomi dei branch

- Dai sempre ai branch un nome che spiega la modifica, per esempio "correggi-avviso-quota". Mai nomi automatici come "claude/project-thread-xxxxxx": se la sessione parte su un branch così, crea o rinomina il branch con un nome chiaro prima del primo push.
