# Schema usato nella verifica

Fonte ufficiale: https://github.com/pagescms/pagescms

Clone locale: versione applicativa 2.1.8, commit `6f4e860a35d934406580287e7042e5e111e207a1`, acquisito il 26 settembre 2026.

`vendor/pages-cms/config-schema.ts` e `registry.ts` sono copie integrali dei file ufficiali. La licenza MIT è inclusa. `scripts/check-cms.mjs` transpila lo schema e sostituisce solo gli import: Zod proviene dalla dipendenza bloccata, il registro dei tipi viene ricavato dalle chiamate `registerField` del sorgente. Nessun componente React viene avviato.

La versione esatta distribuita su app.pagescms.org non è stata identificata. La configurazione è stata comunque caricata e provata sul servizio ospitato il 26 settembre 2026: creazione/modifica di una notizia, blocchi riordinati, PGN incollato e caricato da file, svuotamento del campo testuale. Vedere README per le verifiche e i limiti di questa fase.
