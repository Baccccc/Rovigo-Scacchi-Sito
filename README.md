# Rovigo Scacchi — preparazione Pages CMS

**Stato: configurazione locale pronta e verificata. Collegamento al servizio ospitato da completare. Frontend e importazione WordPress non ancora eseguiti.**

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

I contenuti del vecchio sito non sono ancora importati. Gli archivi sono vuoti; la home è una bozza e gli altri file contengono impostazioni iniziali neutre. I colori sono valori provvisori, non un nuovo progetto grafico.

## Collegamento a Pages CMS

1. Creare un repository GitHub privato dedicato al sito. Caricare **il contenuto di questa cartella**, così `.pages.yml` si trova nella radice del repository. Non caricare la cartella superiore, i backup o il clone `pages-cms`.
2. Accedere al [servizio ufficiale](https://app.pagescms.org) con GitHub. Abilitare l'accesso dell'app al solo repository del sito.
3. Aprire repository e ramo `main` nel pannello. Verificare che appaiano tutte le 11 sezioni.
4. Provare un articolo in bozza: creare, salvare, riaprire, modificare titolo e testo. Verificare che il nome file resti invariato. Archiviare la prova; non eliminarla senza autorizzazione.
5. Provare una pagina con due sezioni riordinabili, poi immagini, PDF e file PGN. La prova sul servizio reale è ancora da eseguire.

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
- `tests/`: esempi inventati, eseguiti in memoria e mai inseriti tra i contenuti pubblici.
- `vendor/pages-cms/`: schema ufficiale con licenza, usato solo per la verifica.
- `.github/workflows/check-cms.yml`: verifica automatica a ogni push e pull request.

Il salvataggio `merge: true` preserva chiavi non gestite; la nostra verifica rifiuta comunque nuovi campi senza editor. [Documentazione ufficiale](https://pagescms.org/docs/configuration/settings/).

Le funzionalità di impaginazione usano i [blocchi standard](https://pagescms.org/docs/configuration/fields/block/) del servizio. Le etichette e la struttura editoriale sono personalizzate; il tema grafico del pannello ospitato resta quello di Pages CMS.
