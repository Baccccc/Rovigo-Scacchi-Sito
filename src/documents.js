export const normalizeDocumentSearch = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it');
export function matchesDocumentQuery(text, query) {
  const normalized = normalizeDocumentSearch(text);
  return normalizeDocumentSearch(query).trim().split(/\s+/).filter(Boolean).every(term => normalized.includes(term));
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
    count.textContent = `${found} ${found === 1 ? (count.dataset.singular || 'documento') : (count.dataset.plural || 'documenti')}`;
    empty.hidden = found !== 0;
  };
  field.addEventListener('input',update);
  archive.querySelector('form').addEventListener('submit',event => { event.preventDefault(); update(); });
  archive.querySelector('[data-document-filter]').hidden = false;
  update();
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-document-archive]').forEach(initDocumentArchive);
