# Stato del sito nel CMS

## Cosa vede chi usa il CMS

La prima voce del menu si chiama **Stato del sito**. Dice se l'ultima modifica è online o bloccata, perché, e cosa fare. Si aggiorna da sola circa 3 minuti dopo ogni salvataggio. I campi sono in sola lettura.

## Cosa permette Pages CMS (servizio ufficiale)

- Il CMS non ha una pagina di avvisi o un messaggio configurabile nella panoramica.
- Il CMS non legge lo stato di GitHub Actions o di Cloudflare.
- Il CMS mostra però ogni file di contenuto, con campi `readonly: true`. Questo file può quindi fare da bacheca.
- `actions` può avviare un workflow, ma non mostra il suo esito. Il pulsante «Controlla il sito» resta com'era.

## Come funziona

1. Un salvataggio nel CMS fa un commit su `main`.
2. Parte «Verifica contenuti CMS» (`check-cms.yml`).
3. Quando finisce, parte «Stato pubblicazione» (`stato-pubblicazione.yml`, evento `workflow_run`).
4. `scripts/publication-status.mjs` legge il log del controllo, aspetta fino a 10 minuti l'esito di Cloudflare Workers Builds, e scrive `content/settings/publication-status.yaml` in italiano semplice.
5. Il commit «Stato pubblicazione: aggiornato [skip ci]» salva il file su `main`.

## Perché non si blocca e non gira in tondo

- Il commit usa il token di Actions: GitHub non avvia altri controlli da quel commit. C'è anche `[skip ci]`.
- Salta gli esiti vecchi: scrive solo se il commit controllato è l'ultimo di contenuto su `main`.
- Se lo script o il salvataggio falliscono, il passaggio finisce lo stesso: il sito non cambia.
- Il file è dichiarato nello schema (`.pages.yml`) e passa `npm run check:cms`. Il sito non lo legge.

## Cosa resta da fare a mano

- Il workflow `workflow_run` parte solo dopo l'unione in `main`.
- Impostazioni del repository GitHub → Actions → Generale → Permessi del workflow: deve essere consentito «Read and write permissions».
- Se `main` ha una regola di protezione, `github-actions[bot]` deve poter scrivere direttamente.
- Il commit di stato fa partire anche una build di Cloudflare. È una build in più, innocua.
- Se Cloudflare Workers Builds non scrive check o stati su GitHub, la riga Cloudflare dice «Nessuna informazione ricevuta». Il controllo GitHub funziona lo stesso.
- Opzionale: notifiche email di GitHub per gli Actions falliti (profilo GitHub → Notifications → Actions).

## Prova locale

```powershell
node --test tests/publication-status.test.mjs
```
