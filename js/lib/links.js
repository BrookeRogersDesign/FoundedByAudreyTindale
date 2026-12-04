// Every outbound shopping link goes through here, so affiliate rules,
// UTM tagging and click tracking live in one place.

const UTM = { utm_source: 'the-digital-closet', utm_medium: 'referral' };

export function resolveShopUrl(product, context = '') {
  const base = product.affiliate?.url || product.url;
  if (!base) return null;
  try {
    const url = new URL(base);
    // Affiliate URLs are usually pre-built by the network: don't tamper with them.
    if (!product.affiliate) {
      for (const [k, v] of Object.entries(UTM)) url.searchParams.set(k, v);
      if (context) url.searchParams.set('utm_content', context);
    }
    return url.toString();
  } catch {
    return base;
  }
}

export function shopLinkAttrs(product, context) {
  const sponsored = Boolean(product.affiliate);
  return {
    href: resolveShopUrl(product, context),
    target: '_blank',
    rel: sponsored ? 'sponsored noopener' : 'noopener',
    'data-product': product.id,
    'data-context': context,
    'aria-label': `Shop ${product.name} by ${product.brand} (opens in a new tab)`,
  };
}

// One delegated listener reports every outbound click as a DOM event.
// Hook analytics in later with: document.addEventListener('dc:outbound', e => ...)
export function initOutboundTracking(products) {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-product]');
    if (!link) return;
    const product = products.get(link.dataset.product);
    document.dispatchEvent(new CustomEvent('dc:outbound', {
      detail: { productId: link.dataset.product, context: link.dataset.context, affiliate: Boolean(product?.affiliate), href: link.href },
    }));
  });
}
