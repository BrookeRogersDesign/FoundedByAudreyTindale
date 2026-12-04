import { h, clear, formatPrice } from '../lib/dom.js';
import { shopLinkAttrs } from '../lib/links.js';

// Get the Look: an inspiration photo with numbered dots on each piece, and a
// shoppable list beside it (content/get-the-look.json). Hovering or focusing a
// dot highlights its piece, and the other way round.
export function mountGetTheLook(root, { getTheLook, products }) {
  const data = getTheLook || {};
  const looks = (data.looks || []).filter((l) => l.pieces?.length && !l.hidden);
  if (!looks.length) { root.hidden = true; return; }

  const num = (i) => String(i + 1).padStart(2, '0');
  const photo = h('div', { class: 'gtl__photo' });
  const list = h('ol', { class: 'gtl__pieces' });
  const lookTitle = h('h3', { class: 'gtl__look-title' });
  const total = h('p', { class: 'gtl__total' });
  const also = h('div', { class: 'gtl__also' });
  const video = h('p', { class: 'gtl__video' });

  const switcher = looks.length > 1
    ? h('div', { class: 'gtl__switch', role: 'tablist', 'aria-label': 'Looks' },
        looks.map((l, i) => h('button', { type: 'button', role: 'tab', class: 'gtl__tab', onclick: () => show(i) }, `${num(i)} ${l.title}`)))
    : null;

  root.append(
    h('header', { class: 'gtl__head' },
      h('p', { class: 'eyebrow' }, data.eyebrow || 'Get the Look'),
      h('h2', { class: 'gtl__title' }, data.headline || 'Get the Look'),
      data.intro ? h('p', { class: 'gtl__intro' }, data.intro) : null,
      switcher),
    h('div', { class: 'gtl__body' },
      photo,
      h('div', { class: 'gtl__side' }, lookTitle, list, also, total, video)));

  function mark(i, on) {
    root.querySelectorAll(`[data-piece="${i}"]`).forEach((el) => el.classList.toggle('is-hot', on));
  }

  function show(index) {
    const look = looks[index];
    switcher?.querySelectorAll('.gtl__tab').forEach((t, i) => t.setAttribute('aria-selected', String(i === index)));

    // Flat-lay looks: real product photos laid out like an outfit illustration.
    // Each tile is w% of the board wide and square-ish, centred on its spot.
    const flat = look.layout === 'flatlay';
    const ratio = look.ratio || '1412 / 1152';
    photo.className = `gtl__photo${flat ? ' gtl__photo--flatlay' : ''}`;
    photo.style.setProperty('--ratio', ratio);
    photo.style.background = flat ? (look.background || '#f4ebdd') : '';
    const [rw, rh] = ratio.split('/').map(Number);
    const tileH = (pc) => pc.spot.w * (rw / rh) * 1.15; // tile height as % of board height
    const dotAt = (pc) => flat
      ? { left: `${pc.spot.x + pc.spot.w / 2 - 2}%`, top: `${pc.spot.y - tileH(pc) / 2 + 3}%` }
      : { left: `${pc.spot.x}%`, top: `${pc.spot.y}%` };
    clear(photo).append(
      flat
        ? h('div', { class: 'gtl__board', role: 'img', 'aria-label': look.alt || look.title },
            look.pieces.map((pc, i) => {
              const p = products.get(pc.product);
              return p && pc.spot ? h('span', {
                class: 'gtl__tile', dataset: { piece: i },
                style: { left: `${pc.spot.x}%`, top: `${pc.spot.y}%`, width: `${pc.spot.w}%`, '--r': `${pc.spot.r || 0}deg` },
              }, h('img', { src: p.image, alt: '', loading: 'lazy', decoding: 'async' })) : null;
            }))
        : h('img', { class: 'gtl__img', src: look.image, alt: look.alt || look.title, loading: 'lazy', decoding: 'async' }),
      look.quote ? h('p', { class: 'gtl__quote', 'aria-hidden': 'true' }, look.quote) : null,
      ...look.pieces.map((pc, i) => pc.spot ? h('a', {
        class: 'gtl__dot', href: `#gtl-piece-${i}`, dataset: { piece: i },
        style: dotAt(pc),
        'aria-label': `${num(i)}: ${pc.label}`,
        onmouseenter: () => mark(i, true), onmouseleave: () => mark(i, false),
        onfocus: () => mark(i, true), onblur: () => mark(i, false),
      }, num(i)) : null),
      look.credit ? h('p', { class: 'gtl__credit' }, look.credit) : null);

    lookTitle.textContent = look.title;
    clear(list);
    let sum = 0, priced = true;
    // Pieces with a dot get a full row; the rest go in "Also in the look".
    const main = look.pieces.filter((pc) => pc.spot || !products.get(pc.product));
    const extras = look.pieces.filter((pc) => !pc.spot && products.get(pc.product));
    clear(also);
    if (extras.length) {
      const all = look.pieces.filter((pc) => products.get(pc.product)).length;
      also.append(look.collection
        ? h('a', { class: 'gtl__all', href: look.collection, target: '_blank', rel: 'sponsored noopener' }, `Shop all ${all} pieces in the look ↗`)
        : h('p', { class: 'gtl__all' }, `+ ${extras.length} more pieces`));
    }
    clear(video);
    if (look.video) video.append(h('a', { href: look.video, target: '_blank', rel: 'noopener' }, 'Watch the video ↗'));
    main.forEach((pc) => {
      const i = look.pieces.indexOf(pc);
      const p = products.get(pc.product);
      if (p?.price) sum += p.price; else priced = false;
      const price = p ? formatPrice(p.price, p.currency) : '';
      const inner = [
        h('span', { class: 'gtl__num' }, num(i)),
        h('span', { class: 'gtl__media' }, p ? h('img', { src: p.image, alt: '', loading: 'lazy' }) : h('span', { class: 'gtl__media-empty' }, '?')),
        h('span', { class: 'gtl__text' },
          h('span', { class: 'gtl__label' }, pc.label, pc.match === 'similar' ? h('span', { class: 'gtl__match' }, 'Similar') : null),
          p ? h('span', { class: 'gtl__name' }, p.brand) : null,
          pc.note ? h('span', { class: 'gtl__note' }, pc.note) : null),
          h('span', { class: 'gtl__shop' }, p ? [price ? `${price} · ` : '', 'Shop ↗'] : 'Link coming soon'),
      ];
      const piece = p
        ? h('a', { class: 'gtl__piece', ...shopLinkAttrs(p, `get-the-look-${look.id}`) }, inner)
        : h('div', { class: 'gtl__piece is-soon' }, inner);
      list.append(h('li', {
        id: `gtl-piece-${i}`, dataset: { piece: i },
        onmouseenter: () => mark(i, true), onmouseleave: () => mark(i, false),
      }, piece));
    });
    total.textContent = sum && priced ? `The whole look from ${formatPrice(sum, products.values().next().value?.currency)}` : '';
  }

  show(0);
}
