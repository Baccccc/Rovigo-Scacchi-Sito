# Circolo Scacchistico Rodigino

Sito statico del Circolo Scacchistico Rodigino, gestito con [Pages CMS](https://app.pagescms.org/Baccccc/Rovigo-Scacchi-Sito/main). Il repository GitHub è [Baccccc/Rovigo-Scacchi-Sito](https://github.com/Baccccc/Rovigo-Scacchi-Sito).

## Contenuti e funzioni

Il backup WordPress è stato importato in 217 file di contenuto e impostazioni. Le raccolte includono 31 notizie, 25 pagine, 6 partite, 9 tornei, 135 documenti e 3 categorie. Home, galleria, tornei e deliberazioni usano blocchi modificabili nel CMS. I media mantengono gli URL originali sotto `public/wp-content/uploads/`. Il logo e i colori nero/arancione provengono dal vecchio sito.

La ricerca è disponibile in `/cerca/`. Le partite PGN hanno una scacchiera navigabile. I commenti WordPress non sono stati riattivati, come richiesto. Alcune pagine legali sono bozze perché il testo non è nel backup; non sono inventati testi normativi.

Il dettaglio dell'importazione e dei limiti del backup è in [docs/importazione.md](docs/importazione.md). La configurazione SEO, i redirect e la pubblicazione sono in [docs/seo-deploy.md](docs/seo-deploy.md).

## CMS

`.pages.yml` configura 11 sezioni: pagine, notizie, tornei, partite, documenti, categorie, impostazioni del circolo, home, menu, aspetto e sito. Il pannello ufficiale Pages CMS è stato verificato online con la creazione, modifica e riapertura di contenuti e PGN. Le modifiche al CMS vengono salvate nel repository e la build le rende visibili nel sito.

Tutti i campi usati dal frontend sono nello schema CMS. `npm run check:cms` verifica 218 file di contenuto, riferimenti e vincoli. Il servizio Pages CMS non mostra messaggi personalizzati per ogni vincolo: la build e GitHub Actions bloccano contenuti non validi.

## Verifica locale

Richiede Node.js 24 e le dipendenze di `package-lock.json`.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
npx wrangler dev --config wrangler.preview.jsonc
```

`npm run build` valida il CMS, genera il sito in `dist/`, crea sitemap, robots e redirect e controlla link interni, metadati e dati strutturati. La build archivia la precedente `dist/` in `.dist-archive/` e tiene solo le ultime 3: le più vecchie vengono cancellate. GitHub Actions esegue test e build a ogni push e pull request.

## Pubblicazione

`wrangler.preview.jsonc` distribuisce un Worker di anteprima separato dal dominio, con `noindex`. `wrangler.jsonc` configura il Worker di produzione; il traffico su `rovigoscacchi.it` passa al nuovo sito solo dopo aver completato e verificato route o Custom Domain su Cloudflare. Il dominio canonico è `https://rovigoscacchi.it`, senza `www`.

## Struttura

- `content/`: dati modificabili nel CMS.
- `public/wp-content/uploads/`: media e PDF importati con URL storici.
- `src/`: stile e JavaScript del frontend.
- `scripts/`: importazione, build, SEO e controlli.
- `tests/`: test del contratto CMS e PGN.
- `vendor/pages-cms/`: schema ufficiale Pages CMS usato per la verifica.

Leggere [AGENTS.md](AGENTS.md) prima delle modifiche. Ogni nuovo campo di contenuto deve essere configurato nel CMS e letto dal frontend. Pages CMS usa `merge: false`: campi esterni allo schema non sono preservati quando un file viene salvato dal pannello.
