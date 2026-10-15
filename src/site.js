const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#site-nav');
const header = document.querySelector('.site-header');
const hero = document.querySelector('.page-home .home-intro');
if (header && hero) {
  let scheduled = false;
  const updateHeader = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // The hero moves up with the page at 60% speed until it leaves the screen.
      const distance = Math.min(Math.max(window.scrollY, 0), hero.offsetTop + hero.offsetHeight);
      hero.style.setProperty('--hero-parallax-y', `${distance * 0.4}px`);
    }
  };
  const scheduleHeaderUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      updateHeader();
    });
  };
  updateHeader();
  addEventListener('scroll', scheduleHeaderUpdate, { passive: true });
  addEventListener('resize', scheduleHeaderUpdate);
}
document.querySelectorAll('[data-external-embed]').forEach(container => {
  container.querySelector('[data-load-embed]')?.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = container.dataset.src;
    iframe.title = container.dataset.title;
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    if (container.dataset.kind === 'video') iframe.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
    container.replaceChildren(iframe);
  });
});

const homeSections = document.querySelectorAll('.page-home main > .content-section');
if (homeSections.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const section of homeSections) {
    if (section.getBoundingClientRect().top < innerHeight * .95) continue;
    section.classList.add('home-reveal');
    observer.observe(section);
  }
  document.addEventListener('focusin', event => {
    const section = event.target.closest?.('.home-reveal');
    if (section) {
      section.classList.add('is-visible');
      observer.unobserve(section);
    }
  });
}
if (menu && nav) {
  menu.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('is-open', !expanded);
  });
  for (const button of nav.querySelectorAll('.submenu-toggle')) {
    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      for (const other of nav.querySelectorAll('.submenu-toggle')) {
        other.setAttribute('aria-expanded', 'false');
        other.closest('.has-submenu')?.classList.remove('is-open');
      }
      button.setAttribute('aria-expanded', String(!expanded));
      button.closest('.has-submenu')?.classList.toggle('is-open', !expanded);
    });
  }
  document.addEventListener('pointerdown', event => {
    for (const item of nav.querySelectorAll('.has-submenu.is-open')) {
      if (item.contains(event.target)) continue;
      item.classList.remove('is-open');
      item.querySelector('.submenu-toggle')?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (nav.classList.contains('is-open')) menu.focus();
    nav.classList.remove('is-open');
    menu.setAttribute('aria-expanded', 'false');
    for (const button of nav.querySelectorAll('.submenu-toggle')) {
      button.setAttribute('aria-expanded', 'false');
      button.closest('.has-submenu')?.classList.remove('is-open');
    }
  });
}

for (const carousel of document.querySelectorAll('[data-image-carousel]')) {
  const slides = [...carousel.querySelectorAll('.image-carousel-slide')];
  const dots = [...carousel.querySelectorAll('[data-carousel-go]')];
  const toggle = carousel.querySelector('[data-carousel-action="toggle"]');
  if (slides.length < 2) continue;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeIndex = 0;
  let userPaused = reducedMotion;
  let pointerInside = false;
  let focusInside = false;
  let timer;
  const show = index => {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === activeIndex;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
    });
    dots.forEach((dot, i) => {
      if (i === activeIndex) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  };
  const updateToggle = () => {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(userPaused));
    toggle.setAttribute('aria-label', userPaused ? 'Riprendi la rotazione delle immagini' : 'Metti in pausa la rotazione delle immagini');
    toggle.innerHTML = userPaused
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  };
  const stop = () => clearInterval(timer);
  const start = () => {
    stop();
    if (!userPaused && !pointerInside && !focusInside) timer = setInterval(() => show(activeIndex + 1), 8000);
  };
  dots.forEach((dot, i) => dot.addEventListener('click', () => { show(i); start(); }));
  toggle?.addEventListener('click', () => {
    userPaused = !userPaused;
    updateToggle();
    start();
  });
  carousel.addEventListener('mouseenter', () => { pointerInside = true; stop(); });
  carousel.addEventListener('mouseleave', () => { pointerInside = false; start(); });
  carousel.addEventListener('focusin', () => { focusInside = true; stop(); });
  carousel.addEventListener('focusout', event => { if (!carousel.contains(event.relatedTarget)) { focusInside = false; start(); } });
  updateToggle();
  show(0);
  start();
}

for (const historySection of document.querySelectorAll('[data-history]')) {
  const slides = [...historySection.querySelectorAll('[data-history-slide]')];
  const dots = [...historySection.querySelectorAll('[data-history-go]')];
  let activeIndex = 0;
  const show = index => {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== activeIndex; });
    dots.forEach((dot, i) => {
      if (i === activeIndex) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  };
  if (slides.length < 2) continue;
  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));
  historySection.querySelectorAll('[data-history-step]').forEach(button => {
    button.addEventListener('click', () => show(activeIndex + Number(button.dataset.historyStep)));
  });
  historySection.addEventListener('keydown', event => {
    if (!event.target.closest('.history-navigation')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(activeIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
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

const galleryLinks = [...document.querySelectorAll('.gallery a[data-lightbox]')];
if (galleryLinks.length && typeof HTMLDialogElement !== 'undefined') {
  const dialog = document.createElement('dialog');
  dialog.className = 'lightbox';
  dialog.setAttribute('aria-label', 'Fotografia ingrandita');
  dialog.innerHTML = '<div class="lightbox-bar"><span class="lightbox-count"></span><button class="lightbox-close" type="button">Chiudi <span aria-hidden="true">×</span></button></div><img class="lightbox-image" alt=""><div class="lightbox-bottom"><p class="lightbox-caption"></p><div class="lightbox-nav"><button type="button" data-direction="-1" aria-label="Fotografia precedente">←</button><button type="button" data-direction="1" aria-label="Fotografia successiva">→</button></div></div>';
  document.body.append(dialog);
  const fullImage = dialog.querySelector('.lightbox-image');
  const caption = dialog.querySelector('.lightbox-caption');
  const count = dialog.querySelector('.lightbox-count');
  const close = dialog.querySelector('.lightbox-close');
  const navigation = dialog.querySelector('.lightbox-nav');
  let activeLinks = [];
  let activeIndex = 0;
  let opener = null;
  function showImage() {
    const selected = activeLinks[activeIndex];
    fullImage.src = selected.href;
    fullImage.alt = selected.querySelector('img')?.alt || '';
    caption.textContent = selected.closest('figure')?.querySelector('figcaption')?.textContent || fullImage.alt;
    count.textContent = `${activeIndex + 1} / ${activeLinks.length}`;
    navigation.hidden = activeLinks.length < 2;
  }
  for (const link of galleryLinks) {
    link.addEventListener('click', event => {
      if (typeof dialog.showModal !== 'function') return;
      event.preventDefault();
      opener = link;
      activeLinks = [...link.closest('.gallery').querySelectorAll('a[data-lightbox]')];
      activeIndex = activeLinks.indexOf(link);
      showImage();
      dialog.showModal();
      close.focus();
    });
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => opener?.focus());
  function step(direction) {
    activeIndex = (activeIndex + direction + activeLinks.length) % activeLinks.length;
    showImage();
  }
  navigation.querySelectorAll('button').forEach(button => button.addEventListener('click', () => step(Number(button.dataset.direction))));
  dialog.addEventListener('keydown', event => {
    if (activeLinks.length < 2) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
}
