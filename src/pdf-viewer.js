const viewers = [...document.querySelectorAll('[data-pdf-file]')];

if (viewers.length) {
  const pdfjs = await import('/assets/pdfjs/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.mjs';

  const selectedPages = (value, count) => {
    if (!value.trim()) return Array.from({ length: count }, (_, index) => index + 1);
    const pages = new Set();
    for (const part of value.split(',')) {
      const [first, last = first] = part.trim().split(/\s*-\s*/).map(Number);
      for (let page = first; page <= last && page <= count; page++) pages.add(page);
    }
    return [...pages].sort((a, b) => a - b);
  };

  for (const viewer of viewers) {
    const status = viewer.querySelector('.pdf-status');
    const target = viewer.querySelector('.pdf-pages');
    try {
      const pdf = await pdfjs.getDocument({ url: viewer.dataset.pdfFile }).promise;
      const pages = selectedPages(viewer.dataset.pdfPages || '', pdf.numPages);
      if (!pages.length) throw new Error('Nessuna delle pagine scelte è presente nel PDF.');
      status.textContent = `${pages.length} ${pages.length === 1 ? 'pagina' : 'pagine'} del PDF`;
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          renderPage(pdf, entry.target).catch(() => {
            entry.target.textContent = 'Pagina non disponibile. Scarica il PDF per consultarla.';
          });
        }
      }, { rootMargin: '600px' });
      for (const number of pages) {
        const figure = document.createElement('figure');
        figure.className = 'pdf-page';
        figure.dataset.page = String(number);
        figure.setAttribute('aria-label', `Pagina ${number} del PDF`);
        figure.innerHTML = `<div class="pdf-page-placeholder">Pagina ${number}</div><figcaption>Pagina ${number}</figcaption>`;
        target.append(figure);
        observer.observe(figure);
      }
    } catch {
      status.textContent = 'Anteprima non disponibile. Puoi scaricare il PDF dal link qui sotto.';
    }
  }

  async function renderPage(pdf, figure) {
    const number = Number(figure.dataset.page);
    const page = await pdf.getPage(number);
    const natural = page.getViewport({ scale: 1 });
    const width = Math.min(figure.clientWidth || 800, 1100);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: (width / natural.width) * pixelRatio });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${Math.ceil(viewport.height / pixelRatio)}px`;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Pagina ${number} del PDF`);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    figure.querySelector('.pdf-page-placeholder')?.replaceWith(canvas);
    page.cleanup();
  }
}
