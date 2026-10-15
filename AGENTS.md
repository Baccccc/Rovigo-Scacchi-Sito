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
9. Non cancellare file o cartelle senza conferma esplicita di Bac immediatamente precedente e con i percorsi esatti. Nel CMS Bac può eliminare pagine e corsi; per le altre raccolte usare lo stato Archiviato. La libreria media standard ha controlli propri, non è una barriera di sicurezza.
10. Backup e analisi locali restano fuori dal repository del sito. Non copiare SQL, wp-config, utenti, ordini, credenziali, cache, plugin o log nel sito pubblico.

## Stato e verifica

CMS collegato a `Baccccc/Rovigo-Scacchi-Sito`, ramo `main`. Creazione/modifica notizia, riordino blocchi, PGN incollato, upload PGN e svuotamento del campo testuale verificati nel pannello reale. Le tre prove sono archiviate. I primi upload immagini/PDF vanno verificati durante la migrazione.
Frontend e migrazione non ancora eseguiti. Non pubblicare una nuova homepage vuota. Eseguire `npm run check:cms` e `npm test`; dopo la migrazione provare anche l'anteprima del sito. I test YAML non sono una prova del frontend.
