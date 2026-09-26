# Riconciliazione importazione WordPress → Pages CMS

Fonte: backup Hostinger del 5 settembre 2026, letto come dati. SQL e PHP non sono stati eseguiti né copiati.
Gli originali del backup rimangono invariati. Questo report riporta solo nomi e percorsi degli allegati da verificare, non i dati contenuti.

## Contenuti

| Origine pubblicata | Destinazione CMS | Esito |
| --- | --- | --- |
| 31 articoli WordPress | `content/news/` | 31 importati e pubblicati |
| 29 pagine WordPress | Home, footer, 25 pagine, 2 residui demo | Home e 23 pagine pubblicate; privacy/cookie in bozza; footer in navigation; residui demo esclusi |
| 6 portfolio scacchistici | `content/games/` | 6 PGN importati, scacchiera invertita, URL `/partite/<slug>/` conservati |
| 4 tabelle TablePress | `content/tournaments/` | 9 righe importate per categoria, date incerte mantenute come etichetta |
| 3 categorie pubbliche | `content/categories/` | 3 importate; vecchie rotte `/category/` reindirizzate |
| 135 allegati documento registrati | `content/documents/` | 135 schede con file sorgente; Bac ha autorizzato la ripubblicazione degli stessi PDF già pubblici |

Le 58 voci della pagina Deliberazioni sono riconciliate con 58 schede documento e raggruppate per anno.
Galleria: 15 immagini in un blocco CMS, con descrizioni verificate visivamente.
Home: intro, galleria, notizie automatiche, schede tornei, partite automatiche e storia come blocchi separati.

## Media e URL

- 81 HTML pubblici archiviati analizzati: 743 URL immagine distinte; 722 presenti nel nuovo `public`, 21 senza corrispondenza esatta nel backup.
- 876 file selezionati in `public/wp-content/uploads/`, 207,730,603 byte. Nessuna copia indiscriminata di `uploads`.
- 300 URL media nei record CMS attivi; 0 riferimenti a file assenti, escluso il campo storico `legacy`.
- Due allegati indicati nei metadati WordPress non esistono nel filesystem recuperato: `2025/02/Convocazione-Assemblea-Ordinaria-1.pdf`, `2024/09/PREMIO-GIOVANILE-Comunicazione-ISTITUZIONE.pdf`. Non sono stati inventati.
- I PDF estratti come `.pdf0` (`Comunicato-Organizzativo-n°-1.pdf`, `Bando-3°-Memorial-Landi-2025-.pdf`) sono stati copiati con il nome `.pdf` originale; la precedente analisi locale ne verifica SHA-256 identico al tar.
- Vecchio link allegato `180--SAGRA-DI-SAN-BORTOLO.pdf`: il file recuperato ha `180-^-SAGRA-DI-SAN-BORTOLO.pdf`. La scheda usa il percorso reale; il valore `legacy.url` conserva quello storico.

### Immagini referenziate negli HTML ma assenti dal backup

- `2018/06/pr8.jpg`
- `2022/07/title-bg-1.png`
- `2024/09/Logo-FSI-e1726581739963.jpg`
- `2025/08/PER-COPERTINA-1340x1536.jpg`
- `2025/08/PER-COPERTINA-150x150.jpg`
- `2025/08/PER-COPERTINA-1787x2048.jpg`
- `2025/08/PER-COPERTINA-262x300.jpg`
- `2025/08/PER-COPERTINA-600x600.jpg`
- `2025/08/PER-COPERTINA-600x688.jpg`
- `2025/08/PER-COPERTINA-768x880.jpg`
- `2025/08/PER-COPERTINA-894x1024.jpg`
- `2025/08/PER-COPERTINA.jpg`
- `2026/02/Ennio-Giuriato-1-150x150.jpg`
- `2026/02/Ennio-Giuriato-1-300x300.jpg`
- `2026/02/Ennio-Giuriato-1-600x602.jpg`
- `2026/02/Ennio-Giuriato-1.jpg`
- `2026/02/PITACCO-CELADON-150x150.jpg`
- `2026/02/PITACCO-CELADON-300x296.jpg`
- `2026/02/PITACCO-CELADON-600x593.jpg`
- `2026/02/PITACCO-CELADON-600x600.jpg`
- `2026/02/PITACCO-CELADON.jpg`

## SEO e impostazioni

- URL canonico `https://rovigoscacchi.it` senza www; titolo e descrizione del sito dal backup e dalla meta description Yoast della home.
- Meta Yoast specifiche importate solo dove presenti: home, una pagina e una notizia. Variabili Yoast risolte; nessun noindex storico rilevato nei record importati. Altre schede usano la generazione SEO del frontend.
- Menu principale ricostruito dall’ordine WordPress; voci senza destinazione trasformate in link a pagine esistenti. Due sedi e orari sono campi CMS in `club`.
- Redirect per tre archivi categoria, due percorsi tassonomia partite e archivio Uncategorized in `site.redirects`. Le sei partite e le pagine ordinarie mantengono gli slug.
- Contatto renderizzato dal blocco CMS e da `club`; codice fiscale presente nel vecchio footer/contatto omesso per la regola sui dati fiscali. Privacy e cookie restano bozze perché il database ha corpi vuoti; non è stato inventato testo legale.

## Allegati PDF già pubblici: inventario di controllo

I PDF seguenti sono nella copia locale `public`. Lo scan testuale cerca indicatori fiscali, bancari e personali; alcuni sono illeggibili automaticamente. Il 26 settembre 2026 Bac ha confermato esplicitamente di ripubblicare gli stessi PDF già pubblici, senza modificarli. Nessun file è stato spostato o cancellato.

| Percorso pubblico | Motivo | Record CMS che lo referenziano |
| --- | --- | --- |
| `/wp-content/uploads/2024/09/BANDO-3°-TROFEO-CITTA-DI-ROVIGO-1.pdf` | identificatori fiscali, coordinate bancarie | `content/documents/bando-3-trofeo-citta-di-rovigo-1-3192.yaml`, `content/news/3-trofeo-citta-di-rovigo.yaml` |
| `/wp-content/uploads/2024/09/BANDO-3°-TROFEO-CITTA-DI-ROVIGO.pdf` | identificatori fiscali, coordinate bancarie | `content/documents/bando-3-trofeo-citta-di-rovigo-2952.yaml` |
| `/wp-content/uploads/2024/09/CLASS-TORNEO-A-San-Martino-2023.pdf` | lettura PDF non riuscita | `content/documents/class-torneo-a-san-martino-2023-2946.yaml` |
| `/wp-content/uploads/2024/09/CLASS-TORNEO-B-San-Martino-2023.pdf` | lettura PDF non riuscita | `content/documents/class-torneo-b-san-martino-2023-2947.yaml` |
| `/wp-content/uploads/2024/09/CLASS-TORNEO-OPEN-San-Martino-2023.pdf` | lettura PDF non riuscita | `content/documents/class-torneo-open-san-martino-2023-2948.yaml` |
| `/wp-content/uploads/2024/09/Rovigobanca-natale-2023-bando-con-patrocinio-Comune-Rovigo.pdf` | coordinate bancarie | `content/documents/rovigobanca-natale-2023-bando-con-patrocinio-comune-rovigo-2958.yaml` |
| `/wp-content/uploads/2024/10/Verbale-Assemblea-10-03-2024-e-bilancio-consult.pdf` | nome da verificare | `content/documents/verbale-assemblea-10-03-2024-e-bilancio-consult-3248.yaml` |
| `/wp-content/uploads/2024/12/BVR-Natale-2024-bando-REL-1.pdf` | coordinate bancarie | `content/documents/bvr-natale-2024-bando-rel-1-3650.yaml` |
| `/wp-content/uploads/2025/03/VERBALE-ASSEMBLEA-ORIDNARIA-16-02-2025-APPROVAZ-BILANCIO.pdf` | nome da verificare | `content/documents/verbale-assemblea-oridnaria-16-02-2025-approvaz-bilancio-3782.yaml` |
| `/wp-content/uploads/2025/04/ALL-2-LISTA-ATLETI-1.pdf` | nome da verificare, dati personali | `content/documents/all-2-lista-atleti-1-3867.yaml`, `content/news/campionato-regionale-under-18-a-squadre-2025.yaml` |
| `/wp-content/uploads/2025/04/ALL-3-PRIVACY-1.pdf` | identificatori fiscali | `content/documents/all-3-privacy-1-3868.yaml`, `content/news/campionato-regionale-under-18-a-squadre-2025.yaml` |
| `/wp-content/uploads/2025/04/Campionato-Regionale-Giovanile-a-squadre-2025-completo-2.pdf` | identificatori fiscali, coordinate bancarie, dati personali | `content/documents/campionato-regionale-giovanile-a-squadre-2025-completo-2-3869.yaml`, `content/news/campionato-regionale-under-18-a-squadre-2025.yaml` |
| `/wp-content/uploads/2025/11/Natale-di-Scacchi-a-Rovigo-2025.pdf` | coordinate bancarie | `content/documents/natale-di-scacchi-a-rovigo-2025-4203.yaml` |
| `/wp-content/uploads/2025/12/CLASSIFICA-FINALE-2025-MATRICI-UNITE.pdf` | identificatori fiscali | `content/documents/classifica-finale-2025-matrici-unite-4258.yaml`, `content/pages/premio-carlo-pento.yaml` |
| `/wp-content/uploads/2025/12/NATALE-DI-SCACCHI-A-ROVIGO-2025-REV-3-PATROCINIO.pdf` | coordinate bancarie | `content/documents/natale-di-scacchi-a-rovigo-2025-rev-3-patrocinio-4239.yaml` |
| `/wp-content/uploads/2025/12/PREMIO-CARLO-PENTO-2025-MATRICE-C-Ponderaz-Risultati-Positivi.pdf` | identificatori fiscali | `content/documents/premio-carlo-pento-2025-matrice-c-ponderaz-risultati-positivi-4254.yaml` |
| `/wp-content/uploads/2026/01/Verbale-09-12-2025.pdf` | identificatori fiscali | `content/documents/verbale-09-12-2025-4301.yaml` |
| `/wp-content/uploads/2026/02/BILANCIO-CONSUNTIVO-2025-COMPLETO.pdf` | nome da verificare | `content/documents/bilancio-consuntivo-2025-completo-4374.yaml`, `content/news/convocazione-assemblea-ordinaria-dei-soci.yaml` |
| `/wp-content/uploads/2026/02/BILANCIO-CONSUNTIVO-ESERCIZIO-2024.pdf` | nome da verificare | `content/documents/bilancio-consuntivo-esercizio-2024-4376.yaml` |
| `/wp-content/uploads/2026/02/BILANCIO-PREVENTIVO-2026-COMPLETO.pdf` | nome da verificare | `content/documents/bilancio-preventivo-2026-completo-4373.yaml`, `content/news/convocazione-assemblea-ordinaria-dei-soci.yaml` |
| `/wp-content/uploads/2026/02/BILANCIO-PREVENTIVO-ESERCIZIO-2025.pdf` | nome da verificare | `content/documents/bilancio-preventivo-esercizio-2025-4377.yaml` |
| `/wp-content/uploads/2026/02/RELAZIONE-DI-BILANCIO-2025.pdf` | nome da verificare | `content/documents/relazione-di-bilancio-2025-4378.yaml` |
| `/wp-content/uploads/2026/02/RELAZIONE-DI-BILANCIO-2026.pdf` | nome da verificare | `content/documents/relazione-di-bilancio-2026-4375.yaml`, `content/news/convocazione-assemblea-ordinaria-dei-soci.yaml` |
| `/wp-content/uploads/2026/05/ASSEMBLEA-ORDINARIA-BILANCIO-01-03-2026.pdf` | nome da verificare | `content/documents/assemblea-ordinaria-bilancio-01-03-2026-4582.yaml` |
| `/wp-content/uploads/2026/05/BANDO-CAMP-REG-U-18-SQUADRE-2026-COMPLETO-COMPRESSO.pdf` | identificatori fiscali, coordinate bancarie, dati personali | `content/documents/bando-camp-reg-u-18-squadre-2026-completo-compresso-4552.yaml` |
| `/wp-content/uploads/2026/05/Ricevuta-di-Registrazione.pdf` | nome da verificare | `content/documents/ricevuta-di-registrazione-4574.yaml` |

Totale PDF segnalati dallo scan: **26**. L'elenco resta utile per eventuale revisione editoriale successiva.

## Verifiche e limiti

- `npm run check:cms`: 217 file validati, inclusi i tre record tecnici archiviati.
- I contenuti dei PDF scansionati sono stati letti per rilevare indicatori, ma i PDF immagine senza testo estraibile non sono attestati come privi di dati sensibili.
- Rendering, link interni, ricerca e scacchiera PGN sono stati verificati nella build e nel browser locale. Le modifiche ai nuovi record importati dal pannello Pages CMS richiedono verifica dopo il push; questa importazione non equivale a deploy sul dominio.
- `scripts/import-wordpress.py` genera i record iniziali; `scripts/import-wordpress.refine.py` applica tre trasformazioni controllate; `scripts/import-wordpress.media.py` copia solo immagini referenziate dagli HTML; `scripts/import-wordpress.quarantine.py` è solo in modalità lettura senza `--apply`.
