# Rovigo Scacchi — preparazione Pages CMS

**Stato: Pages CMS collegato e verificato online. Frontend e importazione WordPress non ancora eseguiti.**

- [Apri il pannello del sito](https://app.pagescms.org/Baccccc/Rovigo-Scacchi-Sito/main)
- [Repository GitHub privato](https://github.com/Baccccc/Rovigo-Scacchi-Sito)

Questa cartella è la radice del nuovo sito e del futuro repository GitHub. Il pannello sarà quello di [Pages CMS](https://app.pagescms.org): non servono un server CMS, un database WordPress o l'installazione locale del sorgente Pages CMS.

## Cosa è pronto

| Sezione nel pannello | Cosa potrà modificare il cliente |
| --- | --- |
| Home e Pagine | Titoli, contenuti e sezioni riordinabili |
| Notizie | Nuovi articoli, data, categorie, foto, allegati e partite |
| Tornei | Tornei divisi per tipo, date, luogo, bandi e classifiche |
| Partite | File PGN o PGN incollato, commento e orientamento scacchiera |
| Documenti | File, titolo, data e tipo di documento |
| Categorie notizie | Nuove categorie senza codice |
| Circolo e contatti | Nome, contatti pubblici, indirizzo, orari e link social |
| Menu e piè di pagina | Voci, sottomenu, link e testi |
| Aspetto | Colori principali e icona del sito |
| Impostazioni sito | Descrizione, lingua, indirizzo e redirect |

I contenuti del vecchio sito non sono ancora importati. Sono presenti tre prove inventate, tutte in stato Archiviato: una notizia, una pagina a sezioni e una partita PGN. La home è una bozza e gli altri file contengono impostazioni iniziali neutre. I colori sono valori provvisori, non un nuovo progetto grafico.

## Collegamento a Pages CMS

Il repository privato `Baccccc/Rovigo-Scacchi-Sito`, ramo `main`, è collegato al servizio ufficiale con l'account Baccccc. L'app aveva già accesso al nuovo repository; non sono state modificate le sue autorizzazioni.

Verificato il 26 settembre 2026 nel pannello reale:

- Caricamento delle 11 sezioni e delle 4 librerie media.
- Creazione di una notizia archiviata, modifica di titolo e testo, riapertura con accenti conservati e nome file invariato.
- Creazione di una pagina con blocchi testo e lista notizie, riordino tramite i comandi del pannello e verifica dell'ordine nel file salvato su GitHub.
- Salvataggio e riapertura di un PGN incollato con commento e variante; successivo caricamento del file PGN e salvataggio del relativo riferimento.
- Svuotamento del campo PGN testuale, salvataggio e controllo del risultato nel repository con `merge: false`.
- Recupero dei file salvati dal CMS e superamento della validazione locale e dei 10 test.

Il caricamento PGN dal browser è riuscito dopo l'abilitazione dell'accesso agli URL dei file nell'estensione Chrome. Il file salvato conserva il testo originale, normalizzando i fine riga Git su Windows. Immagini e PDF sono configurati ma non sono stati caricati in questa prova; verificarli con i primi allegati durante la migrazione. [Istruzioni per l'estensione](https://developers.openai.com/codex/app/chrome-extension#upload-files).

I controlli locali e GitHub Actions segnalano campi mancanti, riferimenti rotti e combinazioni incoerenti. Questi controlli **non aggiungono messaggi personalizzati al form del servizio Pages CMS**: per esempio il vincolo “file PGN oppure testo” viene verificato dal controllo del repository. Il frontend dovrà eseguire lo stesso controllo prima di pubblicare.

## Verifica locale

Richiede Node.js 24. Dipendenze bloccate da `package-lock.json`.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run check:cms
npm test
```

Non c'è ancora un comando `build`: questa consegna prepara il CMS prima della migrazione del sito. Cloudflare non è ancora collegato e non è stato eseguito alcun deploy.

## Regola per lavorare con l'AI

Leggere [AGENTS.md](AGENTS.md). Ogni nuovo contenuto deve avere un campo nel CMS e un componente che lo legga. Se l'AI introduce un campo non configurato, la verifica fallisce. Questo aiuta a mantenere il sito editabile, ma la corrispondenza tra pannello e frontend andrà provata sul sito reale dopo la migrazione.

## Come sono salvati i dati

- `.pages.yml`: pannello, etichette italiane, librerie e campi.
- `content/`: file YAML leggibili da CMS e futuro frontend; nessun database necessario.
- `public/wp-content/uploads/`: futura destinazione degli allegati, mantiene la struttura dei vecchi URL.
- `scripts/`: validazione dei contenuti e contratto da integrare nella futura build.
- `tests/`: test in memoria e un file PGN inventato per verificare il caricamento. Le tre prove effettuate nel pannello sono riconoscibili nelle raccolte e archiviate.
- `vendor/pages-cms/`: schema ufficiale con licenza, usato solo per la verifica.
- `.github/workflows/check-cms.yml`: verifica automatica a ogni push e pull request.

Il salvataggio usa `merge: false`: riscrive i campi dal modulo senza conservare chiavi esterne allo schema. Tutti i dati devono quindi avere un campo in `.pages.yml`; la verifica rifiuta nuovi campi senza editor. Svuotamento e salvataggio sono stati verificati sul servizio reale. [Documentazione ufficiale](https://pagescms.org/docs/configuration/settings/).

Le funzionalità di impaginazione usano i [blocchi standard](https://pagescms.org/docs/configuration/fields/block/) del servizio. Le etichette e la struttura editoriale sono personalizzate; il tema grafico del pannello ospitato resta quello di Pages CMS.
