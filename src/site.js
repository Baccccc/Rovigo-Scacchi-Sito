const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#site-nav');
if (menu && nav) {
  menu.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('is-open', !expanded);
  });
}

const search = document.querySelector('#site-search');
if (search) {
  const form = search.querySelector('form');
  const field = form?.querySelector('input[name="q"]');
  const results = search.querySelector('.search-results');
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('it');
  let index = [];
  fetch('/search-index.json').then(response => response.ok ? response.json() : []).then(entries => { index = entries; if (new URLSearchParams(location.search).has('q')) run(); });
  function run() {
    const query = field.value.trim();
    const params = new URLSearchParams(location.search);
    if (query) params.set('q', query); else params.delete('q');
    history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
    if (!query) { results.replaceChildren(); return; }
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const matches = index.filter(item => terms.every(term => normalize(`${item.title} ${item.text}`).includes(term))).slice(0, 50);
    const heading = document.createElement('h2');
    heading.textContent = matches.length ? `${matches.length} risultati` : 'Nessun risultato';
    results.replaceChildren(heading);
    const list = document.createElement('ul');
    for (const item of matches) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = item.url;
      a.textContent = item.title;
      li.append(a);
      if (item.description) { const p = document.createElement('p'); p.textContent = item.description; li.append(p); }
      list.append(li);
    }
    results.append(list);
  }
  if (new URLSearchParams(location.search).has('q')) field.value = new URLSearchParams(location.search).get('q');
  form?.addEventListener('submit', event => { event.preventDefault(); run(); });
}
