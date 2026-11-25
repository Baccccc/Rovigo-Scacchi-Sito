# Correzioni Documenti e logo, 25 novembre 2026

Questa richiesta successiva di Bac supera il requisito Copia link del primo intervento. Il logo completo viene ridotto da 240 a 210 px su desktop e da 210 a 185 px su mobile. La pagina Documenti del sito conserva ricerca, archivio e download; vengono tolti pulsanti, campi e comportamento Copia link.

La lista richiesta da Bac riguarda la libreria di tutti i file caricati nel CMS, non la pagina del sito. Nel servizio ufficiale è la voce Media, prima chiamata PDF e documenti e ora Tutti i documenti. È distinta dalla raccolta Schede Documenti, lista ricercabile per titolo o file delle sole schede YAML. Gli allegati diretti non creano automaticamente schede.

## Indagine nel CMS

Verificati il pannello reale su main e il sorgente ufficiale della versione di riferimento. La libreria media mostra i file a card, in ordine alfabetico, e offre creazione di cartelle. Non mostra un campo di ricerca; lo schema media non accetta configurazioni di ricerca o layout. Le opzioni view.layout e view.search sono proprie delle raccolte di contenuti. Modificare la raccolta di schede non cambia la libreria dei file.

I nomi nella barra laterale e la descrizione della raccolta chiariscono la distinzione. Non vengono inventate schede per tutti i file, non vengono spostati documenti esistenti e non viene pubblicato uno strumento amministrativo sul sito. Una ricerca integrata o una lista nella libreria media richiederebbero una modifica al servizio Pages CMS; non fanno parte di questa configurazione.

## Verifiche

27 test superati, controllo dello schema ufficiale su 217 file e build di 208 pagine con verifica output. Il test dell’archivio conserva ricerca/download e protezione HTML, verificando l’assenza di controlli Copia link. Il catalogo e i filtri di pubblicazione restano invariati.

Screenshot prima/dopo e riscontri del browser vengono conservati fuori dal repository, in ../.local-analysis/feedback-cms-correttivi-20261125. Il collaudo visivo sul ramo e la verifica finale del deploy sono registrati nella consegna in chat.
