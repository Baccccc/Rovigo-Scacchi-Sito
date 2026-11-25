# Schema usato nella verifica

## Verifica dello stato del form, 25 novembre 2026

`vendor/pages-cms/form-state.ts` contiene quattro funzioni copiate senza modifiche da `lib/schema.ts` dello stesso commit ufficiale indicato sotto: `deepMap`, `initializeState`, `getDefaultValue`, `sanitizeObject`. La licenza MIT è quella già inclusa nella cartella. Il test le esegue con registro dei valori predefiniti vuoto, perché i casi verificati riguardano valori esistenti e liste. Verifica la conservazione dei vecchi riferimenti nascosti e lo svuotamento dei nuovi upload; non avvia React, il pannello, l'autenticazione o le API. Non è una prova del servizio ospitato.

## Fonte

Fonte ufficiale: https://github.com/pagescms/pagescms

Clone locale: versione applicativa 2.1.8, commit `6f4e860a35d934406580287e7042e5e111e207a1`, acquisito il 26 settembre 2026.

`vendor/pages-cms/config-schema.ts` e `registry.ts` sono copie integrali dei file ufficiali. La licenza MIT è inclusa. `scripts/check-cms.mjs` transpila lo schema e sostituisce solo gli import: Zod proviene dalla dipendenza bloccata, il registro dei tipi viene ricavato dalle chiamate `registerField` del sorgente. Nessun componente React viene avviato.

La versione esatta distribuita su app.pagescms.org non è stata identificata. La configurazione è stata comunque caricata e provata sul servizio ospitato il 26 settembre 2026: creazione/modifica di una notizia, blocchi riordinati, PGN incollato e caricato da file, svuotamento del campo testuale. Vedere README per le verifiche e i limiti di questa fase.
