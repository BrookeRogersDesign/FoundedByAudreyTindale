import { h, clear } from '../lib/dom.js';
import { productCard } from './product-card.js';
import { createStage } from './closet/stage.js';
import { composeLayers } from './closet/wardrobe.js';

// Smaller sections: nav, intro, Weekly Edit, community, footer.

// Over the hero: centred logo mark + pill CTA only (the hero wordmark is the
// brand). Once scrolled: solid white bar with name and links.
export function mountNav(root, { site }) {
  const { brand, cta = { label: 'Subscribe', href: '#newsletter' } } = site;
  const mark = brand.logo
    ? h('img', { src: brand.logo, alt: '' })
    : h('span', { class: 'nav__monogram' }, brand.monogram || brand.name.slice(0, 2));
  // Contact sits on the right, beside the Shop the Closet button.
  const contact = site.nav.find((item) => /contact/i.test(item.href));
  root.append(
    h('a', { class: 'nav__mark', href: './' }, brand.name),
    h('ul', { class: 'nav__links' }, site.nav.filter((item) => item !== contact).map((item) => h('li', {},
      h('a', { href: item.href, 'aria-current': location.pathname.endsWith(item.href) ? 'page' : null }, item.label)))),
    h('a', { class: 'nav__logo', href: './', 'aria-label': `${brand.name}, home` }, mark),
    h('div', { class: 'nav__end' },
      h('a', { class: 'nav__cta', href: cta.href }, cta.label),
      contact ? h('a', { class: 'nav__contact', href: contact.href, 'aria-current': location.pathname.endsWith(contact.href) ? 'page' : null }, contact.label) : null));

  // Small screens: a "Menu" button opens a full-screen sheet of links.
  const items = [{ label: 'Home', href: './' }, ...site.nav];
  const sheet = h('div', { class: 'menu-sheet', id: 'menu-sheet', hidden: true },
    h('ul', { class: 'menu-sheet__links' }, items.map((item, i) => h('li', {},
      h('a', { href: item.href, onclick: () => setOpen(false), 'aria-current': item.href !== './' && location.pathname.endsWith(item.href) ? 'page' : null },
        h('span', { class: 'menu-sheet__num' }, String(i).padStart(2, '0')), item.label)))),
    h('a', { class: 'btn menu-sheet__cta', href: cta.href, onclick: () => setOpen(false) }, cta.label),
    );
  const toggle = h('button', { type: 'button', class: 'nav__menu', 'aria-expanded': 'false', 'aria-controls': 'menu-sheet', onclick: () => setOpen(sheet.hidden) }, 'Menu');
  function setOpen(open) {
    sheet.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    root.classList.toggle('is-menu-open', open);
    document.documentElement.classList.toggle('no-scroll', open);
    if (open) sheet.querySelector('a')?.focus();
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setOpen(false); toggle.focus(); } });
  matchMedia('(min-width: 1181px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  root.append(toggle, sheet);

  // Pages without a hero (e.g. the gallery) keep the solid bar.
  const hero = document.getElementById('top');
  if (!hero) { root.classList.add('is-solid'); return; }
  new IntersectionObserver(([e]) => root.classList.toggle('is-solid', !e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe(hero);
}

// 02 About: a large statement whose words fill from grey to black as the
// section scrolls through the viewport.
export function mountAbout(root, { site }) {
  const { about } = site;
  const words = about.statement.split(/\s+/).map((w) => h('span', { class: 'about__word' }, w, ' '));
  // No widows: the last two words never split across lines.
  const tail = words.length > 2 ? h('span', { class: 'nowrap' }, ...words.splice(-2)) : null;
  const all = tail ? [...words, ...tail.children] : words;
  root.append(
    h('h2', { class: 'about__statement' }, words, tail),
    about.body ? h('p', { class: 'about__body' }, about.body) : null);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('is-static');
    return;
  }
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = root.getBoundingClientRect();
    // 0 when the section's top hits 85% of the viewport, 1 when its centre reaches 40%.
    const start = innerHeight * 0.85;
    const end = innerHeight * 0.4 - r.height / 2;
    const p = Math.min(1, Math.max(0, (start - r.top) / (start - end)));
    const lit = p * all.length;
    all.forEach((w, i) => w.style.setProperty('--fill', Math.min(1, Math.max(0, lit - i)).toFixed(3)));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

// 04 Curated by Audrey: an evolving directory of her finds. Filters group
// product categories (content/weekly-edit.json -> filters); anything that
// matches none lands in "The Unexpected". Featured Edits link to galleries.
const KINDS = { discovery: 'Discovery', emerging: 'Emerging brand', vintage: 'Vintage find', wishlist: 'Wishlist', recommended: 'Recommended' };

const PREVIEW = 4;
export function mountWeeklyEdit(root, { weeklyEdit, products, galleries = [] }) {
  const filters = weeklyEdit.filters || [];
  const fallback = filters.find((f) => f.id === 'unexpected')?.id || null;
  const sectionOf = (item, product) =>
    item.section || filters.find((f) => (f.categories || []).includes(product.category))?.id || fallback;
  const items = weeklyEdit.items
    .map((entry) => ({ ...entry, product: products.get(entry.product) }))
    .filter((x) => x.product)
    .map((x, i) => ({ ...x, n: i + 1, section: sectionOf(x, x.product) }));
  const used = filters.filter((f) => items.some((x) => x.section === f.id));
  let active = 'all';

  const updated = weeklyEdit.updated || weeklyEdit.week;
  const header = h('header', { class: 'section-head curated__head' },
    h('p', { class: 'eyebrow' }, `04 / ${weeklyEdit.issue}`, updated ? ' · Updated ' : '',
      updated ? h('time', { datetime: updated }, new Date(`${updated}T12:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })) : null),
    h('h2', { class: 'display' }, weeklyEdit.title),
    h('p', { class: 'lede' }, weeklyEdit.intro));

  const chips = h('div', { class: 'chips curated__filters', role: 'group', 'aria-label': 'Browse the finds' });
  const count = h('p', { class: 'curated__count', 'aria-live': 'polite' });
  const grid = h('ol', { class: 'curated-grid' });

  function render() {
    clear(chips);
    for (const f of [{ id: 'all', label: 'All' }, ...used]) {
      chips.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': String(f.id === active), onclick: () => { active = f.id; render(); } }, f.label));
    }
    clear(grid);
    // Homepage shows a short preview; "See more" leads to Shop the Closet.
    const shown = items.filter((x) => active === 'all' || x.section === active);
    shown.slice(0, PREVIEW).forEach((x) => grid.append(find(x, false)));
    count.textContent = `${shown.length} ${shown.length === 1 ? 'find' : 'finds'}`;
  }

  function find({ product, note, kind, n }, lead) {
    const card = productCard(product, { variant: 'card', context: `curated-${weeklyEdit.issue}`, note });
    card.classList.add('find');
    if (lead) card.classList.add('find--lead');
    const media = card.querySelector('.product__media');
    if (media) media.dataset.fit = product.imageFit || 'contain';
    card.prepend(h('p', { class: 'find__num' }, String(n).padStart(2, '0'), kind && KINDS[kind] ? h('span', { class: 'find__kind' }, KINDS[kind]) : null));
    return h('li', {}, card);
  }

  const featured = (weeklyEdit.featured || [])
    .map((id) => galleries.find((g) => g.id === id)).filter(Boolean);
  const edits = featured.length
    ? h('div', { class: 'edits' },
        h('h3', { class: 'subhead' }, 'Featured edits'),
        h('ul', { class: 'edits__list' }, featured.map((g) => {
          const cover = g.cover || g.items.map((it) => products.get(it.product)?.image).find((src) => src && !src.includes('placeholder'));
          return h('li', {}, h('a', { class: 'edit-link', href: `gallery.html?g=${encodeURIComponent(g.id)}` },
            h('span', { class: 'edit-link__media' }, cover ? h('img', { src: cover, alt: '', loading: 'lazy' }) : null),
            h('span', { class: 'edit-link__title' }, g.title),
            h('span', { class: 'edit-link__count' }, `${g.items.length} pieces →`)));
        })))
    : null;

  const more = h('a', { class: 'btn curated__more', href: weeklyEdit.moreHref || 'gallery.html' }, 'See more in Shop the Closet →');
  render();
  root.append(header, h('div', { class: 'curated__bar' }, chips, count), grid, more);
}

export function mountCommunity(root, { site, looks }) {
  const { drops } = site;
  const next = nextWeekday(drops.weekday ?? 5);
  const today = new Date().toISOString().slice(0, 10);

  const archive = h('ol', { class: 'drops' },
    looks.map((look) => {
      const live = !look.drop || look.drop <= today;
      return h('li', { class: `drop${live ? '' : ' is-upcoming'}` },
        h('span', { class: 'drop__num' }, look.number),
        h('span', { class: 'drop__title' }, look.title),
        live
          ? h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => document.dispatchEvent(new CustomEvent('dc:open-look', { detail: { id: look.id } })) }, 'Try it on')
          : h('span', { class: 'drop__soon' }, `Drops ${formatShort(look.drop)}`));
    }));

  const seasonal = h('div', { class: 'seasonal' },
    drops.seasonal.map((s) => h('article', { class: 'seasonal__card' },
      h('p', { class: 'eyebrow' }, s.status), h('h3', {}, s.title), h('p', {}, s.body))));

  root.append(
    h('header', { class: 'section-head' },
      h('p', { class: 'eyebrow' }, drops.eyebrow),
      h('h2', { class: 'display' }, drops.headline),
      h('p', { class: 'lede' }, `Next drop: `, h('time', { datetime: next.toISOString().slice(0, 10) }, next.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })))),
    h('div', { class: 'community__grid' },
      h('div', {}, h('h3', { class: 'subhead' }, 'Outfit drops'), archive),
      h('div', {}, h('h3', { class: 'subhead' }, 'Seasonal edits'), seasonal)));
}

function newsletterForm(cfg) {
  const msg = h('p', { class: 'newsletter__msg', role: 'status' });
  const input = h('input', { type: 'email', id: 'nl-email', name: cfg.emailField || 'email', required: true, autocomplete: 'email', placeholder: 'you@example.com' });
  // A quiet footer column: small title, one line, an underlined email field.
  const form = h('form', { class: 'footer__col newsletter', id: 'newsletter', action: cfg.action || null, method: cfg.method || 'post', 'aria-label': 'Newsletter' },
    h('p', { class: 'footer__col-title' }, cfg.title || 'Get the Edit'),
    h('p', { class: 'newsletter__body' }, cfg.body),
    h('div', { class: 'newsletter__field' },
      h('label', { for: 'nl-email', class: 'sr-only' }, 'Email address'), input,
      h('button', { type: 'submit', class: 'newsletter__go' }, 'Subscribe →')),
    msg);
  form.addEventListener('submit', (e) => {
    if (cfg.action) return; // real provider: let the form post
    e.preventDefault();
    msg.textContent = 'Placeholder: no newsletter provider is connected yet (set newsletter.action in content/site.json).';
  });
  return form;
}

// Fun footer: a scrolling marquee, then a sheet of the closet's blue folded
// paper with the giant wordmark, link columns, Audrey's head as a sticker and
// a round "back to top" sticker.
export function mountFooter(root, { site, heads }) {
  const cfg = site.footer || {};
  const phrases = cfg.marquee || [site.brand.tagline];
  const run = () => h('span', { class: 'marquee__run', 'aria-hidden': 'true' },
    phrases.flatMap((p) => [h('span', {}, p), h('span', { class: 'marquee__star' }, '✦')]));
  const head = heads?.values().next().value;
  const columns = (cfg.columns || []).map((col) => h('nav', { class: 'footer__col', 'aria-label': col.title },
    h('p', { class: 'footer__col-title' }, col.title),
    h('ul', {}, col.links.map((l) => h('li', {}, l.href
      ? h('a', { href: l.href, ...(/^https?:/.test(l.href) ? { target: '_blank', rel: 'noopener' } : {}) }, l.label)
      : h('span', { class: 'is-soon', title: 'Link coming soon' }, l.label))))));
  const top = h('button', { type: 'button', class: 'footer__top', onclick: () => scrollTo({ top: 0, behavior: 'smooth' }) },
    h('span', {}, 'Back', h('br'), 'to top'), h('span', { 'aria-hidden': 'true' }, '↑'));

  root.append(
    h('div', { class: 'marquee' }, h('p', { class: 'sr-only' }, phrases.join(', ')), h('div', { class: 'marquee__track' }, run(), run())),
    h('div', { class: 'footer__sheet' },
      h('div', { class: 'footer__top-row' },
        h('div', { class: 'footer__cols' }, columns, site.newsletter ? newsletterForm(site.newsletter) : null),
        top),
      h('p', { class: 'footer__mark', 'aria-label': site.brand.name }, site.brand.name),
      h('div', { class: 'footer__legal' },
        h('p', { class: 'footer__disclosure' }, site.disclosure),
        h('p', { class: 'footer__small' }, `© ${new Date().getFullYear()} ${site.brand.name}. Curated by ${site.curator.name}.`))));
}

// Dress Up page: every look as a card on the blue paper. Live looks open in
// the closet above; upcoming ones show their drop date.
export function mountLooks(root, content) {
  const { looks } = content;
  // Each card shows a small, still version of the look's collage on its own
  // backdrop (as in the Figma 'More looks' cards).
  const get = (id) => content.products.get(id) || content.heads.get(id);
  const mini = (look) => {
    const wrap = h('span', { class: 'look-card__stage', 'aria-hidden': 'true' });
    const stage = createStage(wrap, { stage: content.stage, label: look.title });
    stage.el.removeAttribute('role');
    stage.render({
      layers: composeLayers({ worn: { head: look.head, ...look.items }, look, slots: content.slots, get }),
      caption: look.caption, captionStyle: look.captionStyle, backdrop: look.backdrop,
    }, { animate: false });
    return wrap;
  };
  const today = new Date().toISOString().slice(0, 10);
  const cards = [];
  const mark = (id) => cards.forEach((c) => c.el.setAttribute('aria-current', String(c.id === id)));
  root.append(
    h('header', { class: 'looks__head' },
      h('h2', { class: 'subhead', id: 'looks-title' }, 'More looks'),
      null),
    h('ol', { class: 'looks' }, looks.map((look) => {
      const live = !look.drop || look.drop <= today;
      const el = h(live ? 'button' : 'div', {
        class: `look-card${live ? '' : ' is-upcoming'}`, ...(live ? { type: 'button', onclick: () => { document.dispatchEvent(new CustomEvent('dc:open-look', { detail: { id: look.id } })); mark(look.id); } } : {}) },
        h('span', { class: 'look-card__paper', 'aria-hidden': 'true' }, look.items ? mini(look) : h('span', { class: 'look-card__caption' }, look.caption || look.title)),
        h('span', { class: 'look-card__num' }, look.number),
        h('span', { class: 'look-card__title' }, look.title),
        h('span', { class: 'look-card__cta' }, live ? 'Try it on →' : `Drops ${formatShort(look.drop)}`));
      cards.push({ id: look.id, el });
      return h('li', {}, el);
    })));
  const fromHash = () => { const m = /^#closet\/([^?/]+)/.exec(location.hash); mark(m ? m[1] : looks[0]?.id); };
  addEventListener('hashchange', fromHash);
  document.addEventListener('dc:look-changed', (e) => mark(e.detail.id));
  fromHash();
}

// Contact page: big headline, a reason picker, and a simple form. With no
// provider set, the form opens the visitor's mail app if an email is set, or
// shows a placeholder message.
export function mountContact(root, { site }) {
  const c = site.contact || {};
  root.append(
    h('header', { class: 'contact__head' },
      h('p', { class: 'eyebrow' }, c.eyebrow || 'Contact'),
      h('h1', { class: 'contact__title' }, c.headline || 'Say Hello'),
      c.intro ? h('p', { class: 'lede' }, c.intro) : null),
    h('div', { class: 'contact__grid contact__grid--solo' },
      inquiryForm({ ...c, id: 'c' })));
}

// Shared enquiry form (contact + stylist pages). With no provider set, it
// opens the visitor's mail app if an email is set, or shows a placeholder.
function inquiryForm({ reasons = [], action, email, method, note, id, reasonLabel = 'What is it about?', extra = [] }) {
  const msg = h('p', { class: 'contact__msg', role: 'status' });
  let reason = reasons[0] || '';
  const reasonInput = h('input', { type: 'hidden', name: 'reason', value: reason });
  const pills = h('div', { class: 'chips contact__reasons', role: 'radiogroup', 'aria-label': reasonLabel });
  const drawPills = () => {
    clear(pills);
    for (const r of reasons) {
      pills.append(h('button', { type: 'button', class: 'chip', role: 'radio', 'aria-checked': String(r === reason), 'aria-pressed': String(r === reason),
        onclick: () => { reason = r; reasonInput.value = r; drawPills(); } }, r));
    }
  };
  drawPills();
  const field = (fid, label, el) => h('label', { class: 'field', for: fid }, h('span', { class: 'field__label' }, label), el);
  const form = h('form', { class: 'contact__form', action: action || null, method: method || 'post' },
    reasons.length ? h('fieldset', { class: 'field' }, h('legend', { class: 'field__label' }, reasonLabel), pills, reasonInput) : null,
    h('div', { class: 'contact__pair' },
      field(`${id}-name`, 'Your name', h('input', { id: `${id}-name`, name: 'name', autocomplete: 'name', required: true })),
      field(`${id}-email`, 'Email', h('input', { id: `${id}-email`, name: 'email', type: 'email', autocomplete: 'email', required: true }))),
    extra.length ? h('div', { class: 'contact__pair' }, extra.map((x) => field(`${id}-${x.name}`, x.label, h('input', { id: `${id}-${x.name}`, name: x.name, placeholder: x.placeholder || '' })))) : null,
    field(`${id}-msg`, 'Message', h('textarea', { id: `${id}-msg`, name: 'message', rows: 6, required: true })),
    h('div', { class: 'contact__send' }, h('button', { type: 'submit', class: 'btn' }, 'Send it ↗'), note ? h('p', { class: 'contact__note' }, note) : null),
    msg);
  form.addEventListener('submit', (e) => {
    if (action) return;
    e.preventDefault();
    const data = new FormData(form);
    if (email) {
      const lines = [data.get('message'), '', ...extra.map((x) => `${x.label}: ${data.get(x.name) || '-'}`), `${data.get('name')} (${data.get('email')})`];
      location.href = `mailto:${email}?subject=${encodeURIComponent(`${reason}: ${data.get('name')}`)}&body=${encodeURIComponent(lines.join('\n'))}`;
    } else {
      msg.textContent = 'Placeholder: no inbox is connected yet (set contact.email or contact.action in content/site.json).';
    }
  });
  return form;
}

// Hire Me page: Audrey's styling services, how it works, and an enquiry form.
export function mountStylist(root, content) {
  const { site, heads } = content;
  const s = site.stylist || {};
  const c = site.contact || {};
  const head = heads?.values().next().value;
  const num = (i) => String(i + 1).padStart(2, '0');
  root.append(
    h('header', { class: 'stylist__hero' },
      h('div', { class: 'stylist__intro' },
        h('p', { class: 'eyebrow' }, s.eyebrow || 'Styling'),
        h('h1', { class: 'stylist__title' }, (s.headline || 'Hire Me').split('\n').map((l) => h('span', {}, l))),
        s.intro ? h('p', { class: 'lede' }, s.intro) : null,
        h('a', { class: 'btn', href: '#enquire' }, 'Book a styling session ↓')),
      stylistCard(content, head)),
    h('section', { class: 'stylist__block', 'aria-labelledby': 'services-title' },
      h('h2', { class: 'subhead', id: 'services-title' }, 'Services'),
      h('ol', { class: 'services' }, (s.services || []).map((x, i) => h('li', { class: 'service' },
        h('span', { class: 'service__num' }, num(i)),
        h('h3', { class: 'service__title' }, x.title),
        h('p', { class: 'service__body' }, x.body),
        h('p', { class: 'service__meta' }, h('span', {}, x.format), h('span', {}, x.price)))))),
    h('section', { class: 'stylist__block', 'aria-labelledby': 'how-title' },
      h('h2', { class: 'subhead', id: 'how-title' }, 'How it works'),
      h('ol', { class: 'steps' }, (s.steps || []).map((x, i) => h('li', { class: 'step' },
        h('span', { class: 'step__num' }, num(i)), h('h3', { class: 'step__title' }, x.title), h('p', {}, x.body))))),
    h('section', { class: 'stylist__block stylist__enquire', id: 'enquire', 'aria-labelledby': 'enquire-title' },
      h('h2', { class: 'stylist__enquire-title', id: 'enquire-title' }, 'Let\'s Get You Dressed'),
      inquiryForm({ ...c, action: s.action || c.action, email: s.email || c.email, reasons: s.reasons, note: s.note, id: 's',
        reasonLabel: 'What are you looking for?',
        extra: [{ name: 'when', label: 'When do you need it?', placeholder: 'A date, or "no rush"' }, { name: 'where', label: 'Where are you based?', placeholder: 'City, or virtual' }] })));
}

function nextWeekday(day) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + (((day - d.getDay()) + 7) % 7 || 7));
  return d;
}
const formatShort = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// Hire Me card: a full outfit collage (the first look) on the blue paper,
// matching the Figma card. Falls back to the head sticker if there are no looks.
function stylistCard(content, head) {
  const card = h('div', { class: 'stylist__card', 'aria-hidden': 'true' });
  const look = content.looks?.find((l) => !l.upcoming) || content.looks?.[0];
  if (look && content.slots) {
    const holder = h('div', { class: 'stylist__outfit' });
    card.append(holder);
    const get = (id) => content.products.get(id) || content.heads.get(id);
    const stage = createStage(holder, { stage: content.stage, label: 'Full outfit collage' });
    stage.render({ layers: composeLayers({ worn: { head: look.head, ...look.items }, look, slots: content.slots, get }), backdrop: 'transparent' }, { animate: false });
  } else if (head) {
    card.append(h('img', { class: 'contact__sticker', src: head.src, alt: '' }));
  }
  card.append(h('p', { class: 'contact__card-note' }, 'Styled by me.', h('br'), 'Worn by you.'));
  return card;
}
