# Feedback CMS, verifica del 25 novembre 2026

Alternativa con Pages CMS ufficiale approvata da Bac. Verifiche essenziali concluse per upload, editor, archivio e conferma di eliminazione; ultima verifica visiva del logo e rilascio in corso. Non eliminato alcun contenuto o file. PR #14, branch agent/feedback-cms-ermanno, worktree sito-feedback-ermanno.

## Richieste e risultati

| Richiesta | Implementazione e verifica |
| --- | --- |
| Caricare dal computer | Upload diretti in Notizie, Tornei, blocchi Documenti di pagine/Home, PDF incorporati condivisi con Corsi/Partite. Elenco file, allegati Corsi e schede Documento avevano già upload. Test di tutti gli utilizzi dello schema; upload reale di TXT e PDF in una notizia sintetica, salvataggio e riapertura riusciti. I vecchi riferimenti nascosti sono conservati dal form e dal rendering, con test sulle funzioni originali Pages CMS. |
| Eliminazione | Operazioni native abilitate per Pagine, Informative, Notizie, Tornei, Corsi, Partite, Documenti, Categorie e Archivio consigli. Media con gestione nativa. Menu Delete e conferma con percorso provati sulla notizia sintetica, poi Cancel; nessuna API di cancellazione chiamata. Effetto della cancellazione simulato solo in memoria: non tocca file o riferimenti di altri contenuti. |
| Link scaricabile nell’editor | Copia link sul sito copia il percorso pubblico assoluto del file. Provata la copia negli appunti, selezione del testo nell’editor, comando Link, incolla, salvataggio e riapertura: href conservato correttamente. L’API appunti assente/negata è coperta dai test della funzione, non simulata nel servizio esterno. In quel caso il sito mostra un campo già selezionato per la copia manuale. |
| Documenti leggibili | Raccolta CMS con titolo, tipo, nome file, stato, ricerca titolo/file e ordine alfabetico. Provate entrambe le ricerche nel servizio ufficiale. La pagina /documenti/ del sito ha elenco responsive con titolo, formato, nome file, provenienza, download e copia. La libreria media ufficiale rimane a card: limite accettato da Bac insieme a questa alternativa. |
| Allegati nell’archivio | Archivio e ricerca includono allegati e PDF dei soli contenuti pubblicati, senza creare schede YAML. Provati con due file sintetici caricati dal CMS: entrambi compaiono una volta nel sito di prova. Rimettendo la notizia in bozza restano conservati sul branch di prova e vengono esclusi dalla build. |
| Hero e logo | Rimossa la sola trama di righe verticali del gradiente effettivamente attivo. Mantenuti rumore e sfumatura. Ripristinato il logo originale completo /media/images/logo_def_idle.png nel campo Logo del CMS, con dimensioni responsive. Nessun nuovo asset o marchio inventato. |

## Causa e comportamento

Il precedente selettore Documento cercava schede YAML in content/documents, mentre Upload salva file nella libreria public/media/documents. Caricare un file senza creare una scheda non lo rende selezionabile da quel campo. Questa separazione è verificata nel modello e nel form; non è dimostrata una causa di cache nella prova iniziale con Ermanno.

I riferimenti storici rimangono nascosti nello schema e sono ancora letti dal sito. Nascondi gli allegati precedenti ne consente la sostituzione nel singolo contenuto senza riscrivere le schede condivise. Un PDF diretto prevale sul vecchio riferimento conservato.

L’archivio raccoglie schede Documento, allegati Notizie/Tornei/Corsi, PDF di Notizie/Tornei/Corsi/Partite e blocchi Documenti/Elenco file di pagine e Home. Deduplica per percorso normalizzato; preferisce il titolo della scheda e usa il nome file come ripiego. Esclude bozze, archivi, seo.noindex, file non collegati, URL esterni e percorsi/estensioni estranei alla libreria. I file non diventano pubblici nell’archivio solo perché esistono nello storage.

Eliminare una scheda non elimina i suoi file né modifica altri contenuti. I riferimenti mancanti sono omessi dal rendering e segnalati nei controlli. La libreria nativa non impedisce di eliminare un media condiviso: controllare gli utilizzi prima della rimozione. Lo script check-usage e il suo workflow sono strumenti tecnici in sola lettura, non una funzione presentata a Ermanno e non un blocco automatico.

## Prove e isolamento

27 test superati, schema ufficiale valido su 14 sezioni e 217 file, build e controlli di 208 pagine, 207 URL sitemap e 680 redirect. Output del ramo di rilascio: 136 documenti unici e corrispondenti voci di ricerca. Nessuna cancellazione reale; sola modifica ai contenuti del rilascio è il campo Logo richiesto esplicitamente.

Collaudo effettivo in app.pagescms.org su prova/cms-ermanno-20261125, separato dal ramo PR e da main. File sintetici TXT/PDF e content/news/prova-sintetica-cms-2026-11-25.yaml restano solo su quel branch, che non viene unito. Salvataggi e percorsi /media/documents verificati anche nel file restituito da GitHub. Build Cloudflare 1c5644ea-64e1-40dd-86c3-7dae1b36a2d8 riuscita sul commit 57d01344ea086cabea35983b9195100567a76f0f, usata per verificare i due documenti pubblicati esclusivamente nell’ambiente di prova. La notizia sintetica è poi stata riportata in bozza.

Account del proprietario usato per il collaudo. Non verificato un secondo account collaboratore. Le prove reali rappresentative di upload riguardano Notizie con allegato e PDF; gli altri punti di configurazione condividono il widget nativo e sono coperti dai controlli del modello, non da salvataggi ripetuti su contenuti reali.

Screenshot autentici desktop/mobile salvati fuori dal repository in ../.local-analysis/feedback-cms-20261125/. Comprendono prima/dopo del sito, upload dal CMS, link nell’editor, lista filtrata e conferma di eliminazione annullata. Le immagini del pannello usano dati sintetici.

## Pipeline e rilascio

Main attiva npm run build e npx wrangler deploy sul Worker rovigo-scacchi-sito; la route rovigoscacchi.it/* serve quel Worker. /admin rimanda con 302 ad app.pagescms.org, servizio distinto che legge .pages.yml del ramo selezionato. La modifica non cambia il codice della libreria media SaaS.

Anteprima PR autorizzata e da mantenere: https://agent-feedback-cms-ermanno-rovigo-scacchi-sito.rovigoscacchi.workers.dev. Anche il ramo di prova usa una preview isolata, senza dati riservati. Nessun nuovo account, servizio CMS, fork ospitato o migrazione. Bac autorizza merge e produzione al completamento dei controlli; gli identificativi effettivi di merge/deploy saranno riportati nella consegna finale dopo verifica.
