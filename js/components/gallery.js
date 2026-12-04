import { h, clear, formatPrice, prefersReducedMotion } from '../lib/dom.js';
import { shopLinkAttrs } from '../lib/links.js';

// Editorial shopping gallery: gallery.html?g=<gallery id>
// A quiet three-column grid of flat-lay photos captioned "PIECE 01". Clicking
// a piece opens a detail view with the shop link; arrows step through pieces.
// Deep links: gallery.html?g=winter-edit#piece-03 opens that piece.
export function mountGallery(root, { galleries, products }) {
  if (!galleries.length) return;
  const params = new URLSearchParams(location.search);
  const gallery = galleries.find((g) => g.id === params.get('g')) || galleries[0];
  const pieces = gallery.items
    .map((item) => ({ product: products.get(item.product), note: item.note }))
    .filter((p) => p.product);
  document.title = `${gallery.title} | The Closet`;

  const label = (i) => `Piece ${String(i + 1).padStart(2, '0')}`;
  // Full flat-lay photos fill the frame; transparent cutouts (SVG/PNG) sit
  // inside it. Override per product with "imageFit": "cover" | "contain".
  const fit = (p) => p.imageFit || (/\.(svg|png|webp)$/i.test(p.image) ? 'contain' : 'cover');

  // ---- Header + gallery switcher -------------------------------------------
  const others = galleries.length > 1
    ? h('nav', { class: 'gallery__switch', 'aria-label': 'Galleries' },
        galleries.map((g) => h('a', { href: `gallery.html?g=${encodeURIComponent(g.id)}`, 'aria-current': g.id === gallery.id ? 'page' : null }, g.title)))
    : null;

  root.append(h('header', { class: 'gallery__head' },
    h('p', { class: 'eyebrow' }, `The Closet · ${pieces.length} pieces`),
    h('h1', { class: 'gallery__title' }, gallery.title),
    gallery.intro ? h('p', { class: 'gallery__intro' }, gallery.intro) : null,
    others));

  // ---- Grid -------------------------------------------------------------
  const grid = h('ol', { class: 'gallery__grid' },
    pieces.map(({ product }, i) => h('li', { class: 'tile', id: `piece-${String(i + 1).padStart(2, '0')}` },
      h('button', { type: 'button', class: 'tile__btn', 'aria-label': `${label(i)}: ${product.name} by ${product.brand}`, onclick: () => open(i) },
        h('span', { class: 'tile__media', dataset: { fit: fit(product) } },
          h('img', { src: product.image, alt: '', loading: i < 6 ? 'eager' : 'lazy', decoding: 'async' })),
        h('span', { class: 'tile__caption' },
          h('span', { class: 'tile__num' }, label(i).toUpperCase()),
          h('span', { class: 'tile__name' }, `${product.brand}, ${product.name}`))))));
  root.append(grid);

  // Tiles rise in as they scroll into view.
  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    grid.querySelectorAll('.tile').forEach((t, i) => { t.style.setProperty('--d', `${(i % 3) * 70}ms`); io.observe(t); });
  } else {
    grid.querySelectorAll('.tile').forEach((t) => t.classList.add('is-in'));
  }

  // ---- Detail view --------------------------------------------------------
  const media = h('div', { class: 'piece__media' });
  const info = h('div', { class: 'piece__info' });
  const prev = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous piece', onclick: () => step(-1) }, '←');
  const next = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next piece', onclick: () => step(1) }, '→');
  const close = h('button', { type: 'button', class: 'piece__close', onclick: () => dialog.close() }, 'Close');
  const dialog = h('dialog', { class: 'piece', 'aria-label': 'Piece details' },
    h('div', { class: 'piece__inner' }, media, info, h('div', { class: 'piece__nav' }, prev, next), close));
  root.append(dialog);

  let current = 0;
  let opener = null;

  function render() {
    const { product, note } = pieces[current];
    media.dataset.fit = fit(product);
    clear(media).append(h('img', { src: product.image, alt: `${product.name} by ${product.brand}` }));
    const commentary = note ?? product.commentary;
    const price = formatPrice(product.price, product.currency);
    clear(info).append(...[
      h('p', { class: 'piece__num' }, `${label(current).toUpperCase()} / ${String(pieces.length).padStart(2, '0')}`),
      h('p', { class: 'piece__brand' }, product.brand),
      h('h2', { class: 'piece__name' }, product.name),
      product.details ? h('p', { class: 'piece__details' }, product.details) : null,
      price ? h('p', { class: 'piece__price' }, price) : null,
      commentary ? h('p', { class: 'piece__note' }, commentary) : null,
      h('a', { class: 'piece__shop', ...shopLinkAttrs(product, `gallery-${gallery.id}`) }, 'Shop now', h('span', { 'aria-hidden': 'true' }, ' ↗')),
      product.affiliate ? h('p', { class: 'piece__disclosure' }, 'Affiliate link') : null,
    ].filter(Boolean));
    history.replaceState(null, '', `#piece-${String(current + 1).padStart(2, '0')}`);
  }

  function open(i) {
    opener = document.activeElement;
    current = i;
    render();
    if (!dialog.open) dialog.showModal();
  }
  function step(d) {
    current = (current + d + pieces.length) % pieces.length;
    render();
  }

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // backdrop click
  dialog.addEventListener('close', () => {
    history.replaceState(null, '', location.pathname + location.search);
    grid.querySelector(`#piece-${String(current + 1).padStart(2, '0')}`)?.scrollIntoView({ block: 'nearest' });
    (opener || grid.querySelectorAll('.tile__btn')[current])?.focus();
  });

  const deep = /^#piece-(\d+)$/.exec(location.hash);
  if (deep) {
    const i = Number(deep[1]) - 1;
    if (pieces[i]) open(i);
  }
}
