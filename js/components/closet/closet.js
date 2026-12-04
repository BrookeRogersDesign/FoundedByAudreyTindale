import { h, clear, formatPrice, announce } from '../../lib/dom.js';
import { createWardrobe, composeLayers } from './wardrobe.js';
import { createStage } from './stage.js';
import { productCard } from '../product-card.js';

// The Digital Closet: look navigation, the collage stage, the wardrobe rail
// (swap pieces by category), a spotlight tag for the selected piece, and the
// "Wearing" list with shop links.
export function mountCloset(root, content) {
  const wardrobe = createWardrobe(content);
  const { slots } = content;
  const pickable = content.railOrder
    .map((id) => wardrobe.slotById.get(id))
    .filter((s) => s && (s.id === 'head' || [...content.products.values()].some((p) => p.slot === s.id)));

  // ---- Look bar -----------------------------------------------------------
  const lookCount = h('span', { class: 'lookbar__count' });
  const lookTitle = h('h3', { class: 'lookbar__title' });
  const prevBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous look', onclick: () => wardrobe.prev() }, '←');
  const nextBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next look', onclick: () => wardrobe.next() }, '→');
  const dots = h('ol', { class: 'lookbar__dots', 'aria-label': 'All looks' },
    wardrobe.looks.map((look, i) => h('li', {},
      h('button', { type: 'button', class: 'dot', 'aria-label': `Look ${look.number}: ${look.title}`, onclick: () => wardrobe.wearLook(i) }))));
  const lookbar = h('div', { class: 'lookbar' },
    prevBtn, h('div', { class: 'lookbar__label' }, lookCount, lookTitle), nextBtn, dots);

  // ---- Stage --------------------------------------------------------------
  const stageWrap = h('div', { class: 'closet__stage' });
  const stage = createStage(stageWrap, { stage: content.stage, interactive: true });
  const spotlight = h('div', { class: 'spotlight', hidden: true, 'aria-live': 'polite' });
  let dismissed = false;
  const closeSpot = h('button', { class: 'spotlight__close icon-btn', type: 'button', 'aria-label': 'Close details', onclick: () => { dismissed = true; wardrobe.select(null); renderSpotlight(); } }, '×');
  stage.onPick = (layer) => wardrobe.select(layer.id);

  const status = h('p', { class: 'closet__status' });
  const toolbar = h('div', { class: 'closet__tools' },
    h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => wardrobe.reset() }, 'Reset look'),
    h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => { wardrobe.shuffle(); announce('Shuffled a new outfit'); } }, 'Surprise me'),
    h('button', { type: 'button', class: 'btn btn--ghost', onclick: copyLink }, 'Copy link'),
    status);

  // ---- Wardrobe rail (tabs per slot) -------------------------------------
  // Open on the first category the current look actually wears (not 'Audrey').
  const firstWorn = () => pickable.find((s) => s.id !== 'head' && wardrobe.state.worn[s.id])?.id;
  let activeSlot = pickable.find((s) => s.id === 'top')?.id || pickable[0].id;
  const tabs = h('div', { class: 'rail__tabs', role: 'tablist', 'aria-label': 'Wardrobe categories' });
  const panel = h('div', { class: 'rail__panel', role: 'tabpanel', id: 'rail-panel', tabindex: '0' });
  const panelLabel = h('p', { class: 'rail__label' });

  function itemsFor(slotId) {
    if (slotId === 'head') return [...content.heads.values()];
    return [...content.products.values()].filter((p) => p.slot === slotId);
  }

  function renderTabs() {
    clear(tabs);
    for (const slot of pickable) {
      const selected = slot.id === activeSlot;
      tabs.append(h('button', {
        type: 'button', role: 'tab', id: `tab-${slot.id}`,
        'aria-selected': String(selected), 'aria-controls': 'rail-panel', tabindex: selected ? '0' : '-1',
        class: 'rail__tab', onclick: () => setTab(slot.id),
      }, slot.label));
    }
    panel.setAttribute('aria-labelledby', `tab-${activeSlot}`);
  }

  function setTab(id, focus = false) {
    activeSlot = id;
    dismissed = false;
    if (wardrobe.state.selected) wardrobe.select(null);
    renderTabs();
    renderPanel();
    if (focus) tabs.querySelector(`#tab-${id}`).focus();
  }

  tabs.addEventListener('keydown', (e) => {
    const i = pickable.findIndex((s) => s.id === activeSlot);
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (move) { e.preventDefault(); setTab(pickable[(i + move + pickable.length) % pickable.length].id, true); }
    if (e.key === 'Home') { e.preventDefault(); setTab(pickable[0].id, true); }
    if (e.key === 'End') { e.preventDefault(); setTab(pickable.at(-1).id, true); }
  });

  function renderPanel() {
    const slot = wardrobe.slotById.get(activeSlot);
    const worn = wardrobe.state.worn[activeSlot];
    panelLabel.textContent = slot.label;
    renderSpotlight();
    clear(panel);
    const grid = h('ul', { class: 'swatches' });
    for (const item of itemsFor(activeSlot)) {
      const on = worn === item.id;
      grid.append(h('li', {},
        h('button', {
          type: 'button', class: 'swatch', 'aria-pressed': String(on),
          'aria-label': item.brand ? `${item.name} by ${item.brand}, ${formatPrice(item.price, item.currency)}` : item.name,
          onclick: () => { dismissed = false; wardrobe.wear(item.id); if (item.slot) wardrobe.select(item.id); },
        },
          h('img', { src: item.cutout?.src || item.src, alt: '', loading: 'lazy' }),
          h('span', { class: 'swatch__name' }, item.name))));
    }
    if (slot.optional) {
      grid.append(h('li', {},
        h('button', { type: 'button', class: 'swatch swatch--none', 'aria-pressed': String(!worn), disabled: !worn, onclick: () => wardrobe.remove(activeSlot) },
          h('span', { class: 'swatch__name' }, `No ${slot.label.toLowerCase()}`))));
    }
    panel.append(grid);
  }

  // ---- Wearing list -------------------------------------------------------
  const wearingList = h('ul', { class: 'wearing__list' });
  const total = h('p', { class: 'wearing__total' });
  const wearingCount = h('span', { class: 'wearing__count' });
  const wearing = h('details', { class: 'wearing' },
    h('summary', { class: 'wearing__title' }, 'Shop the full look ', wearingCount), wearingList, total);

  function renderWearing() {
    clear(wearingList);
    let sum = 0, n = 0;
    for (const slot of slots) {
      const item = content.products.get(wardrobe.state.worn[slot.id]);
      if (!item) continue;
      sum += item.price || 0; n++;
      const row = productCard(item, { variant: 'row', context: `closet-${wardrobe.look.id}` });
      row.classList.toggle('is-selected', wardrobe.state.selected === item.id);
      row.addEventListener('mouseenter', () => stage.highlight(slot.id, 'is-hovered'));
      row.addEventListener('mouseleave', () => stage.highlight(null, 'is-hovered'));
      wearingList.append(row);
    }
    total.textContent = sum ? `Full look ${formatPrice(sum, content.currency)}` : '';
    wearingCount.textContent = `(${n})`;
  }

  function renderSpotlight() {
    const picked = content.products.get(wardrobe.state.selected);
    const item = picked || (dismissed ? null : content.products.get(wardrobe.state.worn[activeSlot]));
    stage.highlight(picked?.slot ?? null);
    clear(spotlight);
    spotlight.hidden = !item;
    if (item) spotlight.append(closeSpot, productCard(item, { variant: 'spot', context: `closet-spotlight-${wardrobe.look.id}` }));
  }

  // ---- Layout -------------------------------------------------------------
  // Figma layout: category pills | collage stage (+ look switcher) | wardrobe
  // drawer with swatches, the selected piece's card and the look actions.
  root.append(h('div', { class: 'closet' },
    h('nav', { class: 'closet__tabs', 'aria-label': 'Wardrobe categories' }, tabs),
    h('div', { class: 'closet__main' }, stageWrap, lookbar),
    h('aside', { class: 'closet__side', 'aria-label': 'Wardrobe' }, panelLabel, panel, spotlight, toolbar, wearing)));

  // ---- Render loop --------------------------------------------------------
  wardrobe.subscribe((state, change) => {
    const look = wardrobe.look;
    lookCount.textContent = `Look ${look.number} / ${String(wardrobe.looks.length).padStart(2, '0')}`;
    lookTitle.textContent = state.customized ? `${look.title} (restyled)` : look.title;
    dots.querySelectorAll('.dot').forEach((d, i) => d.setAttribute('aria-current', i === state.lookIndex ? 'true' : 'false'));

    if (change.type === 'look' && firstWorn() && firstWorn() !== activeSlot) { activeSlot = firstWorn(); renderTabs(); }
    if (change.type !== 'select') {
      stage.render({
        layers: composeLayers({ worn: state.worn, look, slots, get: wardrobe.get }),
        caption: state.customized ? '' : look.caption,
        captionStyle: look.captionStyle,
        backdrop: look.backdrop,
      });
      stage.el.setAttribute('aria-label', describe(state));
      document.dispatchEvent(new CustomEvent('dc:look-changed', { detail: { id: look.id } }));
      renderPanel();
      if (ready && (location.hash.startsWith('#closet') || state.customized || change.type === 'look')) {
        history.replaceState(null, '', wardrobe.toHash());
      }
    }
    renderWearing();
    renderSpotlight();

    if (change.type === 'look') announce(`Look ${look.number}: ${look.title}`);
    if (change.type === 'wear') { const it = wardrobe.get(change.id); announce(`Now wearing ${it.name}${it.brand ? ` by ${it.brand}` : ''}`); }
    if (change.type === 'remove') announce(`Removed ${wardrobe.slotById.get(change.slot).label.toLowerCase()}`);
  });

  function describe(state) {
    const names = slots.map((s) => content.products.get(state.worn[s.id])?.name).filter(Boolean);
    return `Collage of Audrey wearing: ${names.join(', ') || 'nothing yet'}`;
  }

  async function copyLink() {
    const url = location.href.split('#')[0] + wardrobe.toHash();
    try { await navigator.clipboard.writeText(url); status.textContent = 'Link copied'; }
    catch { status.textContent = url; }
    setTimeout(() => { status.textContent = ''; }, 2400);
  }

  // Open a look from anywhere on the page: dispatch 'dc:open-look' with { id }.
  document.addEventListener('dc:open-look', (e) => {
    const i = wardrobe.looks.findIndex((l) => l.id === e.detail.id);
    if (i >= 0) { wardrobe.wearLook(i); root.scrollIntoView({ behavior: 'smooth' }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wardrobe.state.selected) wardrobe.select(null); });
  window.addEventListener('hashchange', () => wardrobe.fromHash(location.hash));

  let ready = false;
  renderTabs();
  if (!wardrobe.fromHash(location.hash)) wardrobe.wearLook(0);
  ready = true;
  return wardrobe;
}
