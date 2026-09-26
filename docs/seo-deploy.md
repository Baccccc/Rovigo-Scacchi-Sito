# SEO tecnico e pubblicazione Cloudflare

## Build

La build deve eseguire `npm run check:cms` prima del rendering e infine `node scripts/seo.mjs`. Il secondo comando legge `content/settings/site.yaml` e `dist/page-manifest.json` (array di `{url, title, date?, lastmod?, noindex?}`), quindi genera:

- `dist/sitemap.xml` con le sole pagine pubblicate e indicizzabili, canonical `https://rovigoscacchi.it` e `lastmod` solo dove esiste una data verificata di ultima modifica significativa. La data di pubblicazione `date` non viene usata come `lastmod`;
- `dist/robots.txt` con il percorso della sitemap;
- `dist/_redirects` dai redirect gestiti nel CMS, con codici 301 e controllo di duplicati, collisioni e cicli.

Il codice delle pagine deve stampare nel `<head>` title, meta description, canonical e Open Graph coerenti con i campi CMS. `structuredData({site,club,url,title,description,type,date,image})` fornisce JSON-LD per SportsOrganization, WebSite e pagina; per `type: 'news'` genera BlogPosting. I dati serializzati vanno protetti da `</script>` tramite escaping di `<`. Le pagine escluse devono avere `noindex` e non apparire nella sitemap. Il manifest deve includere la homepage e tutte le pagine generate, comprese le escluse. Il dominio `https://rovigoscacchi.it` è stato confermato da Bac il 26 settembre 2026.

## Worker

`wrangler.jsonc` dichiara `rovigo-scacchi-sito` con assets statici in `./dist`, 404 reale e URL con slash finale per gli `index.html` annidati. Il nome corrisponde al Worker esistente nell'account Cloudflare `Rovigoscacchi@libero.it's Account` (ID `512a66a6e2c68d48a61f619f46f0b80e`).

Workers Builds usa Node.js 24.18.0 come default al 26 settembre 2026; `.node-version` o `NODE_VERSION` possono fissarlo esplicitamente. Wrangler deve essere una dipendenza locale bloccata da `package-lock.json`, così `npx wrangler deploy` usa la versione del progetto.

Stato verificato via API il 26 settembre 2026: il Worker esiste, l'integrazione GitHub vede `Baccccc/Rovigo-Scacchi-Sito`, ramo `main`, ma `build_command` è vuoto, non risultano build/trigger e il Worker non contiene assets. La zona `rovigoscacchi.it` è attiva su Cloudflare. DNS apex e `www` puntano ancora a Hostinger tramite proxy. La route Worker registrata è `rovigoscacchi.it` senza `/*`; non risulta un Worker Custom Domain. Non affidarsi a questa route per servire il nuovo sito.

Dopo verifica locale e anteprima della build completa, configurare in Workers Builds:

1. Root directory `/`, build command `npm run build`, deploy command `npx wrangler deploy`. Workers Builds installa le dipendenze prima della build usando il lockfile, salvo override esplicito con `SKIP_DEPENDENCY_INSTALL`.
2. Trigger da `main` e preview da rami/PR, verificando che la build esegua anche `check:cms` e la generazione SEO. Cloudflare deve fallire il deploy quando il contenuto CMS è invalido.
3. Associare l'apex al Worker come Custom Domain oppure sostituire la route attuale con `rovigoscacchi.it/*`, secondo la configurazione DNS scelta. Testare homepage, URL interni, 404, media, sitemap e redirect prima di spostare il traffico.
4. Impostare una Cloudflare Redirect Rule da `www.rovigoscacchi.it/*` a `https://rovigoscacchi.it/${path}` con status 301 e query string conservata; verificare che il DNS `www` resti proxied. Il file `_redirects` gestisce i percorsi del sito, non garantisce il redirect di hostname.

Non cambiare DNS, route o pubblicazione prima di una build completa verificata: il dominio ora serve ancora il sito precedente. Conservare i record MX, SPF, DKIM, DMARC e autoconfig della posta.

### Anteprima isolata

`wrangler.preview.jsonc` usa il nome distinto `rovigo-scacchi-preview`, solo `workers.dev` e nessuna route sul dominio. Il Worker `scripts/preview-worker.mjs` inoltra gli asset statici, aggiunge `X-Robots-Tag: noindex, nofollow` a ogni risposta e sostituisce `robots.txt` con `Disallow: /`. Dopo una build locale completa, distribuirlo con `npx wrangler deploy --config wrangler.preview.jsonc` nell'account Cloudflare corretto e controllare l'URL restituito (atteso `rovigo-scacchi-preview.rovigoscacchi.workers.dev`). Questa operazione crea/pubblica un Worker separato: va fatta solo nel passaggio di anteprima coordinato. Testare sull'anteprima rendering e media; verificare redirect e routing finale anche sulla configurazione di produzione, perché la preview aggiunge uno script davanti agli asset.

## Search Console e controlli di rilascio

La verifica della proprietà tramite TXT DNS è presente. Dopo il passaggio del dominio, aprire `https://rovigoscacchi.it/robots.txt` e `https://rovigoscacchi.it/sitemap.xml`, inviare la sitemap in Search Console e usare Controllo URL per homepage e campioni di notizie, pagine, tornei e partite. La presenza in sitemap non garantisce l'indicizzazione.

Controllare inoltre: status 200 sugli URL canonici, 301 dai vecchi URL e da `www`, 404 per URL inesistenti, assenza di redirect a catena, canonical coerente con la destinazione 301, title/description non vuoti, immagini Open Graph accessibili, JSON-LD valido e niente bozze/archivi nella sitemap. Riconciliare i vecchi permalink dal backup WordPress con i redirect CMS e confrontare le esclusioni di Search Console dopo il rilascio.

## Fonti operative

- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Cloudflare Workers Static Assets: redirect](https://developers.cloudflare.com/workers/static-assets/redirects/)
- [Cloudflare Workers: build da Git](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Cloudflare Workers: immagine e runtime di build](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
- [Cloudflare Workers: Static Site Generation](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/)
- [Cloudflare Workers: Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- [Google Search Central: sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google Search Central: dati strutturati Article](https://developers.google.com/search/docs/appearance/structured-data/article)
- [Schema.org: SportsOrganization](https://schema.org/SportsOrganization)
