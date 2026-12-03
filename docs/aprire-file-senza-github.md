# Aprire i file caricati senza GitHub

## Il problema

Nella libreria del CMS («Tutti i documenti», «Immagini», «Partite PGN», «Video») e nei campi file delle schede, il link per aprire un file porta a GitHub. GitHub chiede un account. Il cliente non ce l'ha.

## Cosa permette il CMS ufficiale (2.1.8)

- Il link «View on GitHub» è scritto nel codice del CMS (`components/file/file-options.tsx`, `fields/core/file/edit-component.tsx`). Nessuna opzione di `.pages.yml` lo cambia. `media` accetta solo `input`, `output`, `extensions`, `rename`, ecc.
- `output` serve per scrivere i percorsi nei contenuti. Non cambia il link di apertura.
- Le descrizioni dei campi e i campi `string` sono solo testo: non diventano link cliccabili.
- Nell'editor di testo i link non si aprono con un clic.
- Le immagini hanno già l'anteprima dentro il CMS.

Il sorgente locale `pages-cms` è solo riferimento. Non è stato toccato.

## Soluzione scelta

Pagina del sito di sola consultazione: **https://rovigoscacchi.it/file-caricati/**

1. `scripts/uploaded-files.mjs` legge le cartelle `media` di `.pages.yml` (stesse estensioni ammesse) e elenca i file in `public/media`.
2. `scripts/build-site.mjs` scrive la pagina a ogni build. Ha ricerca, link «Apri il file» in una nuova scheda, `noindex`, fuori dalla sitemap e dal menu.
3. Nel CMS la voce **Aprire i file caricati** (sola lettura) dà l'indirizzo e le istruzioni. I campi Documento e PGN rimandano alla pagina.
4. Non serve alcuna modifica per nuovi file: la pagina legge le cartelle da sola.

## Cosa NON si può ottenere

- Il pulsante «View on GitHub» nella libreria del CMS resta. Il servizio ufficiale non lo permette.
- Il link nel CMS non è cliccabile: si copia l'indirizzo (o lo si salva tra i preferiti) una volta sola.
- Un file nuovo compare nella pagina solo dopo la build (circa 3 minuti). «Stato del sito» dice quando è online.
- La pagina elenca ogni file in `public/media`, anche quelli non collegati a una scheda. Sono già raggiungibili per indirizzo. Nessun file privato: il repository del sito non li contiene (regola 10 di `AGENTS.md`).
- Non sostituisce la pagina pubblica Documenti, che resta com'è.

## Link a un file dentro un testo (3 dicembre 2026)

Il CMS ufficiale non permette di aggiungere «Copia link» ai tre puntini della libreria, né di scegliere un file dalla finestra Link dell'editor: accetta solo un indirizzo scritto a mano (verificato nel sorgente 2.1.8 e 3.0.1, `components/ui/editor/index.tsx`).

Soluzione: nella finestra Link si scrive **solo il nome del file** (es. `Bando torneo 2026.pdf`). `scripts/markdown-file-links.mjs` lo trasforma in fase di build nell'indirizzo pubblico `/media/...`.

- Vale per tutta la libreria (documenti, PGN, immagini, video).
- Spazi, trattini e trattini bassi sono equivalenti; anche maiuscole e accenti. L'estensione si può omettere.
- Nome uguale in più cartelle: si scrive anche la cartella (`Documenti tornei/Bando.pdf`).
- Nome sconosciuto o ambiguo: il testo resta senza link e il build scrive un avviso (non blocca la pubblicazione).
- Il link apre il file (i PDF nel visualizzatore del browser).
- Lo stesso plugin fa leggere i link con spazi nel percorso (`[x](/media/documents/Documenti tornei/x.pdf)`), che prima comparivano come testo grezzo in 5 notizie.

Le istruzioni per il cliente sono nella descrizione di ogni campo di testo e in «Aprire i file caricati». Da provare nel pannello reale: inserimento di un link con il solo nome e salvataggio.

### Menu / con l'elenco dei file

Pages CMS 3.0 (1° dicembre 2026) ha gli snippet nei campi rich-text: si scrive `/` e una parola, il menu filtra per etichetta (sottostringa, senza spazi) e inserisce il contenuto scelto. Non esiste un suggerimento dentro la finestra Link.

- `scripts/file-snippets.mjs` genera una voce per ogni file della libreria (estensioni di `.pages.yml`, niente file nascosti): etichetta `nome · libreria / cartella`, contenuto `[nome leggibile](/media/…percorso codificato)`. Il percorso è completo, quindi non ci sono ambiguità.
- L'elenco sta una sola volta in `.pages.yml`, tra i commenti INIZIO/FINE, con l'ancora `&file_snippets`; gli altri campi rich-text usano `*file_snippets`.
- Il workflow `aggiorna-menu-file.yml` lo riscrive dopo ogni push su `main` che tocca `public/media/**` (commit `[skip ci]`, solo se `check:cms` passa). Un file nuovo compare nel menu dopo circa un minuto e una ricarica del CMS.
- Pages CMS 2.1.8 ignora l'opzione: lo schema 2.1.8 accetta `options` qualsiasi. La versione del servizio ospitato non è verificabile da qui: se il menu non mostra i file, il servizio non è ancora alla 3.0.

### Avvisi in «Stato del sito»

Il build scrive una riga `Avviso link nel testo: …` per ogni link a nome di file non trovato o ambiguo, con pagina e nome più corto da scrivere (`suggestName`). `scripts/publication-status.mjs` legge queste righe dal log del controllo anche quando passa e le mostra nel campo «Link nel testo da sistemare». Il sito resta online.
