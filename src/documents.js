export const normalizeDocumentSearch = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it');
export function matchesDocumentQuery(text, query) {
  const normalized = normalizeDocumentSearch(text);
  return normalizeDocumentSearch(query).trim().split(/\s+/).filter(Boolean).every(term => normalized.includes(term));
}

export async function copyDocumentLink(url, clipboard) {
  try {
    if (!clipboard?.writeText) return false;
    await clipboard.writeText(url);
    return true;
  } catch { return false; }
}

export function initDocumentArchive(archive) {
  const field = archive.querySelector('[data-document-query]');
  const rows = [...archive.querySelectorAll('[data-document-search]')];
  const count = archive.querySelector('[data-document-count]');
  const empty = archive.querySelector('[data-document-empty]');
  const update = () => {
    let found = 0;
    for (const row of rows) {
      row.hidden = !matchesDocumentQuery(row.dataset.documentSearch, field.value);
      if (!row.hidden) found++;
    }
    count.textContent = `${found} ${found === 1 ? 'documento' : 'documenti'}`;
    empty.hidden = found !== 0;
  };
  field.addEventListener('input',update);
  archive.querySelector('form').addEventListener('submit',event => { event.preventDefault(); update(); });
  archive.querySelector('[data-document-filter]').hidden = false;
  for (const button of archive.querySelectorAll('[data-copy-document]')) {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const row = button.closest('[data-document-search]');
      const status = row.querySelector('[data-copy-status]');
      const fallback = row.querySelector('[data-copy-fallback]');
      const input = fallback.querySelector('input');
      button.disabled = true;
      status.textContent = '';
      const copied = await copyDocumentLink(input.value, globalThis.navigator?.clipboard);
      button.disabled = false;
      fallback.hidden = copied;
      status.textContent = copied ? 'Link copiato.' : 'Copia il link selezionato qui sotto.';
      if (!copied) { input.focus(); input.select(); }
    });
  }
  update();
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-document-archive]').forEach(initDocumentArchive);
