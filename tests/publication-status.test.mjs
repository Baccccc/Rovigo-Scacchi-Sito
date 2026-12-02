import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'yaml';
import { validateRecord, config } from '../scripts/cms-contract.mjs';
import { buildStatus, extractReasons, explainLine, renderStatus, summarizeExternal, STATUS_FILE } from '../scripts/publication-status.mjs';

const now = new Date('2026-12-02T10:00:00.123Z');
const base = { sha: '259c477aaaaaaaa', message: 'Modifica: x.yaml · Ermanno\nriga due', runUrl: 'https://github.com/o/r/actions/runs/1', now };
const roundtrip = status => parse(renderStatus(status));

test('il file di stato iniziale è valido per il CMS', () => {
  validateRecord('publication_status', parse(fs.readFileSync(STATUS_FILE, 'utf8')));
});

test('ogni campo del file di stato ha un editor in sola lettura nel CMS', () => {
  const section = config.content.find(c => c.name === 'publication_status');
  assert.ok(section.fields.length > 0 && section.fields.every(f => f.readonly === true));
  assert.equal(config.content[0].name, 'publication_status');
});

test('esito positivo: tutto online, nessuna azione richiesta', () => {
  const data = roundtrip(buildStatus({ ...base, checkConclusion: 'success', cloudflare: 'ok' }));
  validateRecord('publication_status', data);
  assert.equal(data.result, 'ok');
  assert.match(data.headline, /online/);
  assert.equal(data.reasons, '');
  assert.equal(data.checked_at, '2026-12-02T10:00:00Z');
  assert.equal(data.commit, '259c477 · Modifica: x.yaml · Ermanno');
  assert.equal(data.last_ok_at, data.checked_at);
});

test('controllo fallito: bloccato, con motivo e istruzioni, e ricorda l’ultima volta online', () => {
  const reasons = extractReasons('2026-12-02T09:59:00.1Z /documenti/x/: percorso interno mancante /media/documents/a.pdf\n2026-12-02T09:59:01Z ##[error]Process completed with exit code 1.');
  const data = roundtrip(buildStatus({ ...base, checkConclusion: 'failure', cloudflare: 'unknown', reasons, previous: { last_ok_at: '2026-12-01T08:00:00Z' } }));
  validateRecord('publication_status', data);
  assert.equal(data.result, 'blocked');
  assert.match(data.headline, /NON è online/);
  assert.match(data.reasons, /^- La pagina \/documenti\/x\/ punta al file \/media\/documents\/a\.pdf/);
  assert.match(data.what_to_do, /scrivi a Bac/);
  assert.equal(data.last_ok_at, '2026-12-01T08:00:00Z');
});

test('controllo ok ma Cloudflare fallito: bloccato', () => {
  const data = roundtrip(buildStatus({ ...base, checkConclusion: 'success', cloudflare: 'failed', cloudflareUrl: 'https://dash.cloudflare.com/x' }));
  assert.equal(data.result, 'blocked');
  assert.match(data.reasons, /Cloudflare non è riuscito a pubblicare.*dash\.cloudflare\.com/);
});

test('testi con virgolette, due punti e accenti restano validi nel YAML', () => {
  const data = roundtrip(buildStatus({ ...base, message: 'Pagina: "Perché" #1 \ così', checkConclusion: 'failure', reasons: ['Errore: "x": y # z'] }));
  validateRecord('publication_status', data);
  assert.equal(data.commit, '259c477 · Pagina: "Perché" #1 \ così');
  assert.equal(data.reasons, '- Errore: "x": y # z');
});

test('spiega in italiano gli errori noti e riporta quelli sconosciuti', () => {
  assert.match(explainLine('/a/: percorso interno mancante /b/'), /link a \/b\/.*non esiste/);
  assert.match(explainLine('Error: La home è ancora bozza: pubblicarla'), /Home è in bozza/);
  assert.match(explainLine('Error: content/games/x.yaml: PGN non navigabile: mossa illegale'), /PGN che non si apre/);
  assert.deepEqual(extractReasons('Error: qualcosa di strano'), ['Errore tecnico: qualcosa di strano']);
  assert.match(extractReasons('niente di utile')[0], /controllo automatico è fallito/);
  assert.equal(extractReasons(Array.from({ length: 30 }, (_, i) => `/p${i}/: title vuoto`).join('\n')).length, 8);
});

test('legge l’esito di Cloudflare dai check e dagli stati del commit', () => {
  const actions = { app: { slug: 'github-actions' }, status: 'completed', conclusion: 'failure' };
  assert.equal(summarizeExternal([actions]).state, 'unknown');
  assert.equal(summarizeExternal([actions, { app: { slug: 'cloudflare-workers-and-pages' }, status: 'completed', conclusion: 'success' }]).state, 'ok');
  assert.deepEqual(summarizeExternal([{ app: { slug: 'cf' }, status: 'completed', conclusion: 'failure', html_url: 'u' }]), { state: 'failed', url: 'u' });
  assert.equal(summarizeExternal([{ app: { slug: 'cf' }, status: 'in_progress' }]).state, 'pending');
  assert.equal(summarizeExternal([], [{ state: 'failure', target_url: 'v' }]).state, 'failed');
});

test('il workflow non può riavviare sé stesso', () => {
  const workflow = fs.readFileSync('.github/workflows/stato-pubblicazione.yml', 'utf8');
  assert.match(workflow, /workflow_run:/);
  assert.match(workflow, /branches: \[main\]/);
  assert.match(workflow, /\[skip ci\]/);
  assert.doesNotMatch(workflow, /^\s+push:/m);
});
