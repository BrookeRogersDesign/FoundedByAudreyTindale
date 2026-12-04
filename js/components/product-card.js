import { h, formatPrice } from '../lib/dom.js';
import { shopLinkAttrs } from '../lib/links.js';

// One product, three presentations:
//   'card'  - Weekly Edit grid
//   'row'   - compact line in the closet's "Wearing" list
//   'spot'  - spotlight tag that pops up over the closet stage
export function productCard(product, { variant = 'card', context = variant, note } = {}) {
  const commentary = note ?? product.commentary;
  const price = formatPrice(product.price, product.currency);
  const shop = h('a', { class: 'shop-link', ...shopLinkAttrs(product, context) },
    variant === 'row' ? 'Shop' : 'Shop now', h('span', { 'aria-hidden': 'true' }, ' ↗'));

  if (variant === 'row') {
    return h('li', { class: 'product-row', dataset: { id: product.id } },
      h('img', { class: 'product-row__thumb', src: product.image, alt: '', loading: 'lazy' }),
      h('div', { class: 'product-row__text' },
        h('span', { class: 'product-row__brand' }, product.brand),
        h('span', { class: 'product-row__name' }, product.name)),
      h('span', { class: 'product-row__price' }, price),
      shop);
  }

  const meta = [
    h('p', { class: 'product__brand' }, product.brand, product.emerging ? h('span', { class: 'tag' }, 'Emerging') : null),
    h('h3', { class: 'product__name' }, product.name),
    product.details ? h('p', { class: 'product__details' }, product.details) : null,
    price ? h('p', { class: 'product__price' }, price) : null,
    commentary ? h('p', { class: 'product__note' }, commentary) : null,
    product.affiliate ? h('p', { class: 'product__disclosure' }, 'Affiliate link') : null,
    shop,
  ];

  if (variant === 'spot') return h('div', { class: 'product product--spot' }, ...meta);

  return h('article', { class: 'product product--card', dataset: { id: product.id, category: product.category } },
    h('div', { class: 'product__media' },
      h('img', { src: product.image, alt: `${product.name} by ${product.brand}`, loading: 'lazy', decoding: 'async' })),
    h('div', { class: 'product__body' }, ...meta));
}
