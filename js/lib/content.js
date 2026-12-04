// Loads every editable JSON file and links them together.
// Later this is the one place to swap JSON for a CMS (Sanity, Contentful,
// Shopify, Supabase...): keep the returned shape the same and nothing else changes.

const FILES = ['site', 'closet', 'products', 'looks', 'weekly-edit', 'galleries', 'get-the-look'];

export async function loadContent(base = 'content/') {
  const entries = await Promise.all(
    FILES.map(async (name) => {
      const res = await fetch(`${base}${name}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Could not load ${name}.json (${res.status})`);
      return [name, await res.json()];
    })
  );
  const raw = Object.fromEntries(entries);

  const currency = raw.products.currency || 'USD';
  const products = new Map(raw.products.products.map((p) => [p.id, { currency, ...p }]));
  const heads = new Map(raw.closet.heads.map((hd) => [hd.id, { ...hd, slot: 'head', shoppable: false }]));

  const content = {
    site: raw.site,
    stage: raw.closet.stage,
    slots: raw.closet.slots,
    railOrder: raw.closet.railOrder || raw.closet.slots.map((s) => s.id),
    heads,
    products,
    looks: raw.looks.looks,
    weeklyEdit: raw['weekly-edit'].current,
    weeklyArchive: raw['weekly-edit'].archive || [],
    galleries: raw.galleries.galleries || [],
    getTheLook: raw['get-the-look'] || { looks: [] },
    currency,
  };
  validate(content);
  return content;
}

// Warn (don't crash) on broken references so editing JSON is forgiving.
function validate({ slots, heads, products, looks, weeklyEdit, galleries, getTheLook }) {
  for (const l of getTheLook.looks) for (const pc of l.pieces) {
    if (pc.product && !products.has(pc.product)) console.warn(`[content] get the look ${l.id}: unknown product "${pc.product}"`);
  }
  const slotIds = new Set(slots.map((s) => s.id));
  for (const p of products.values()) {
    if (p.slot && !slotIds.has(p.slot)) console.warn(`[content] ${p.id}: unknown slot "${p.slot}"`);
    if (p.slot && !p.cutout?.src) console.warn(`[content] ${p.id}: closet items need cutout.src`);
  }
  for (const look of looks) {
    if (!heads.has(look.head)) console.warn(`[content] look ${look.id}: unknown head "${look.head}"`);
    for (const [slot, id] of Object.entries(look.items)) {
      const p = products.get(id);
      if (!p) console.warn(`[content] look ${look.id}: unknown product "${id}"`);
      else if (p.slot !== slot) console.warn(`[content] look ${look.id}: "${id}" is a ${p.slot}, not a ${slot}`);
    }
  }
  for (const g of galleries) {
    for (const item of g.items) {
      if (!products.has(item.product)) console.warn(`[content] gallery ${g.id}: unknown product "${item.product}"`);
    }
  }
  for (const item of weeklyEdit.items) {
    if (!products.has(item.product)) console.warn(`[content] weekly edit: unknown product "${item.product}"`);
  }
}
