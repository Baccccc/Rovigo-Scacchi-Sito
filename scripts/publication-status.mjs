// Scrive content/settings/publication-status.yaml: lo stato dell'ultima modifica, in italiano semplice.
// Il file è solo informativo: il sito non lo legge e un errore qui non deve mai bloccare niente.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const STATUS_FILE = 'content/settings/publication-status.yaml';
const here = path.dirname(fileURLToPath(import.meta.url));

const clean = line => line
  .replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z\s?/, '')
  .replace(/\u001b\[[0-9;]*m/g, '')
  .replace(/^##\[(error|warning)\]/, '')
  .trim();

// Ogni regola trasforma una riga tecnica del log in una frase che capisce chi non è tecnico.
const rules = [
  [/^(\/\S*): percorso interno mancante (\S+)/, (m) => m[2].startsWith('/media/')
    ? `La pagina ${m[1]} punta al file ${m[2]}, ma quel file non c'è più o è stato spostato. Scegli di nuovo il file nella pagina.`
    : `La pagina ${m[1]} ha un link a ${m[2]}, ma quella pagina non esiste. Correggi il link.`],
  [/^(\/\S*): HTML mancante/, (m) => `La pagina ${m[1]} non si è riuscita a creare.`],
  [/^(\/\S*): title vuoto/, (m) => `La pagina ${m[1]} non ha il titolo.`],
  [/^(\/\S*): (\d+) H1/, (m) => `La pagina ${m[1]} ha ${m[2]} titoli principali invece di uno.`],
  [/^(\/\S*): link non valido (\S+)/, (m) => `La pagina ${m[1]} ha un link scritto male: ${m[2]}`],
  [/^(\/\S*): immagine senza attributo alt/, (m) => `La pagina ${m[1]} ha un'immagine senza descrizione.`],
  [/^Redirect non valido: (.+)/, (m) => `Un reindirizzamento è scritto male: ${m[1]}`],
  [/^Redirect (\S+) .*/, (m) => `Il reindirizzamento da ${m[1]} porta a una pagina che non esiste.`],
  [/^(?:Error: )?(\S+): PGN non navigabile: (.+)/, (m) => `La partita in ${m[1]} ha un PGN che non si apre: ${m[2]}`],
  [/^(?:Error: )?(\S+): PGN vuoto/, (m) => `La partita in ${m[1]} ha un PGN vuoto.`],
  [/^(?:Error: )?La home è ancora bozza/, () => 'La Home è in bozza. Pubblicala dal CMS.'],
  [/^(?:Error: )?SEO: Redirect verso se stesso: (\S+)/, (m) => `Un reindirizzamento punta a sé stesso: ${m[1]}`],
  [/^(?:Error: )?SEO: Il redirect nasconderebbe una pagina pubblicata: (\S+)/, (m) => `Il reindirizzamento da ${m[1]} coprirebbe una pagina che esiste.`],
  [/^(?:Error: )?SEO: (.+)/, (m) => `Controllo SEO: ${m[1]}`],
  [/^(?:Error: )?(\S+): Campo senza editor CMS/, (m) => `Il campo ${m[1]} non ha un editor nel CMS. Avvisa Bac.`],
  [/^(?:Error: )?(\S+): Campo obbligatorio/, (m) => `Manca un campo obbligatorio: ${m[1]}`],
  [/^(?:Error: )?(\S+): File fuori dalla libreria media prevista/, (m) => `Il file scelto in ${m[1]} non è nella libreria giusta.`],
  [/^(?:Error: )?(\S+): Estensione non consentita/, (m) => `Il file scelto in ${m[1]} ha un tipo non ammesso.`],
  [/^not ok \d+ - (.+)/, (m) => `Un controllo automatico non passa: ${m[1]}. Avvisa Bac.`],
];

export function explainLine(raw) {
  const line = clean(raw);
  for (const [pattern, say] of rules) {
    const m = line.match(pattern);
    if (m) return say(m);
  }
  return null;
}

// Cerca nel log le righe d'errore; quelle che non conosce le riporta com'erano.
export function extractReasons(log, max = 8) {
  const out = [];
  const seen = new Set();
  const add = text => { if (text && !seen.has(text)) { seen.add(text); out.push(text); } };
  const lines = String(log ?? '').split(/\r?\n/).map(clean).filter(Boolean);
  for (const line of lines) {
    const known = explainLine(line);
    if (known) add(known);
  }
  if (!out.length) {
    for (const line of lines) {
      if (/^Error:\s/.test(line) && !/^Error: Process completed/.test(line)) add(`Errore tecnico: ${line.replace(/^Error:\s*/, '')}`);
    }
  }
  if (!out.length) add('Il controllo automatico è fallito. Apri i dettagli tecnici o avvisa Bac.');
  return out.slice(0, max);
}

// Avvisi che non bloccano la pubblicazione ma chiedono una correzione nel CMS
// (link nel testo a un file che non c'è o che corrisponde a più file).
export function extractWarnings(log, max = 8) {
  const out = [];
  for (const line of String(log ?? '').split(/\r?\n/).map(clean)) {
    const m = line.match(/^Avviso link nel testo: (.+)/);
    if (m && !out.includes(m[1])) out.push(m[1]);
  }
  return out.length > max ? [...out.slice(0, max), `E altri ${out.length - max} link da sistemare.`] : out;
}

const OK_ACTION = 'Non devi fare niente.';
const WARNING_ACTION = [
  'Le modifiche sono online, ma qualche link nel testo non funziona: sul sito quelle parole restano senza link.',
  '1. Leggi qui sopra quale pagina e quale link.',
  '2. Apri la pagina nel CMS, seleziona le parole del link e premi Link.',
  '3. Scrivi il nome suggerito, oppure togli il link e scrivi / nel testo per scegliere il file dall\'elenco.',
  '4. Salva. Dopo circa 3 minuti questa pagina si aggiorna da sola.',
].join('\n');
const BLOCKED_ACTION = [
  'Il sito online non si rovina: resta la versione di prima.',
  '1. Leggi qui sopra cosa non va.',
  '2. Correggi quel punto nel CMS e salva.',
  '3. Dopo circa 3 minuti questa pagina si aggiorna da sola.',
  '4. Se non riesci, scrivi a Bac e copia queste righe.',
].join('\n');

const quote = value => JSON.stringify(String(value ?? ''));
const block = value => String(value ?? '').split('\n').map(line => `  ${line}`.trimEnd()).join('\n');

// cloudflare: 'ok' | 'failed' | 'pending' | 'unknown'
export function buildStatus({ checkConclusion, cloudflare = 'unknown', cloudflareUrl = '', sha, message = '', runUrl = '', reasons = [], warnings = [], now = new Date(), previous = {} }) {
  const checkOk = checkConclusion === 'success';
  const cloudflareFailed = cloudflare === 'failed';
  const ok = checkOk && !cloudflareFailed;
  const allReasons = [...reasons];
  if (cloudflareFailed) allReasons.push(`Cloudflare non è riuscito a pubblicare il sito.${cloudflareUrl ? ` Dettagli: ${cloudflareUrl}` : ''}`);
  const when = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const first = String(message).split('\n')[0].slice(0, 120);
  const cloudflareText = {
    ok: 'Pubblicato',
    failed: 'Non pubblicato: la costruzione del sito è fallita',
    pending: 'Ancora in corso: controlla tra qualche minuto',
    unknown: 'Nessuna informazione ricevuta',
  }[cloudflare] ?? 'Nessuna informazione ricevuta';
  return {
    result: ok ? 'ok' : 'blocked',
    headline: ok
      ? (warnings.length ? 'Online, ma c\'è un link nel testo da sistemare.' : 'Tutto a posto: le ultime modifiche sono online.')
      : 'ATTENZIONE: l\'ultima modifica NON è online.',
    checked_at: when,
    commit: `${String(sha).slice(0, 7)} · ${first}`.trim(),
    reasons: ok ? '' : allReasons.map(r => `- ${r}`).join('\n'),
    link_warnings: warnings.map(w => `- ${w}`).join('\n'),
    what_to_do: ok ? (warnings.length ? WARNING_ACTION : OK_ACTION) : BLOCKED_ACTION,
    cloudflare: cloudflareText,
    details_url: runUrl,
    last_ok_at: ok ? when : (previous.last_ok_at ?? ''),
  };
}

export function renderStatus(status) {
  const lines = [
    '# File scritto da GitHub Actions (.github/workflows/stato-pubblicazione.yml). Non modificarlo a mano.',
    `result: ${status.result}`,
    `headline: ${quote(status.headline)}`,
    `checked_at: ${quote(status.checked_at)}`,
    `commit: ${quote(status.commit)}`,
    status.reasons ? `reasons: |-\n${block(status.reasons)}` : 'reasons: ""',
    status.link_warnings ? `link_warnings: |-\n${block(status.link_warnings)}` : 'link_warnings: ""',
    `what_to_do: |-\n${block(status.what_to_do)}`,
    `cloudflare: ${quote(status.cloudflare)}`,
    `details_url: ${quote(status.details_url)}`,
    `last_ok_at: ${quote(status.last_ok_at)}`,
  ];
  return lines.join('\n') + '\n';
}

// Esito dei controlli esterni (Cloudflare Workers Builds) letto dai check e dagli stati del commit.
export function summarizeExternal(checkRuns = [], statuses = []) {
  const external = checkRuns.filter(c => c.app?.slug !== 'github-actions');
  const items = [
    ...external.map(c => ({ state: c.status !== 'completed' ? 'pending' : ['success', 'neutral', 'skipped'].includes(c.conclusion) ? 'ok' : 'failed', url: c.html_url })),
    ...statuses.map(s => ({ state: s.state === 'pending' ? 'pending' : s.state === 'success' ? 'ok' : 'failed', url: s.target_url })),
  ];
  if (!items.length) return { state: 'unknown', url: '' };
  const failed = items.find(i => i.state === 'failed');
  if (failed) return { state: 'failed', url: failed.url ?? '' };
  if (items.some(i => i.state === 'pending')) return { state: 'pending', url: '' };
  return { state: 'ok', url: '' };
}

// --- Parte che parla con GitHub: gira solo nell'Action. ---
async function github(pathname, { text = false } = {}) {
  const res = await fetch(`https://api.github.com/${pathname}`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
  });
  if (!res.ok) throw new Error(`GitHub ${pathname}: ${res.status}`);
  return text ? res.text() : res.json();
}

async function runLog(repo, runId, onlyFailed) {
  const { jobs } = await github(`repos/${repo}/actions/runs/${runId}/jobs`);
  let log = '';
  for (const job of jobs.filter(j => !onlyFailed || j.conclusion === 'failure')) log += await github(`repos/${repo}/actions/jobs/${job.id}/logs`, { text: true }).catch(() => '') + '\n';
  return log;
}

async function waitForExternal(repo, sha, minutes) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const deadline = Date.now() + minutes * 60_000;
  for (;;) {
    const [{ check_runs }, { statuses }] = await Promise.all([github(`repos/${repo}/commits/${sha}/check-runs?per_page=100`), github(`repos/${repo}/commits/${sha}/status`)]);
    const result = summarizeExternal(check_runs, statuses);
    if (result.state !== 'pending' || Date.now() > deadline) return result;
    await sleep(20_000);
  }
}

function readPrevious(file) {
  if (!fs.existsSync(file)) return {};
  const m = fs.readFileSync(file, 'utf8').match(/^last_ok_at:\s*"([^"]*)"/m);
  return { last_ok_at: m?.[1] ?? '' };
}

async function main() {
  const { REPO, SHA, RUN_ID, RUN_URL, CHECK_CONCLUSION, COMMIT_MESSAGE = '', WAIT_MINUTES = '10' } = process.env;
  for (const [k, v] of Object.entries({ GITHUB_TOKEN: process.env.GITHUB_TOKEN, REPO, SHA, RUN_ID, CHECK_CONCLUSION })) if (!v) throw new Error(`Manca ${k}`);
  const file = path.join(here, '..', STATUS_FILE);
  const reasons = CHECK_CONCLUSION === 'success' ? [] : extractReasons(await runLog(REPO, RUN_ID, true).catch(() => ''));
  // Gli avvisi sui link si leggono anche quando il controllo passa.
  const warnings = extractWarnings(await runLog(REPO, RUN_ID, false).catch(() => ''));
  const external = await waitForExternal(REPO, SHA, Number(WAIT_MINUTES)).catch(() => ({ state: 'unknown', url: '' }));
  const status = buildStatus({ checkConclusion: CHECK_CONCLUSION, cloudflare: external.state, cloudflareUrl: external.url, sha: SHA, message: COMMIT_MESSAGE, runUrl: RUN_URL, reasons, warnings, previous: readPrevious(file) });
  fs.writeFileSync(file, renderStatus(status));
  console.log(`Stato scritto: ${status.result}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(`Stato pubblicazione non aggiornato: ${error.message}`); });
}
