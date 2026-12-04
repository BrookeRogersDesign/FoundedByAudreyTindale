import { h, clear, prefersReducedMotion } from '../../lib/dom.js';
import { primeAlpha, isOpaqueAt } from '../../lib/alpha-hit.js';

// The collage canvas. Renders positioned, layered transparent cutouts and
// animates pieces in and out like paper being placed on a page.
// Reusable: the closet uses it interactively, the hero montage uses it
// read-only.
//
//   const stage = createStage(el, { stage: content.stage, interactive: true })
//   stage.render({ layers, caption, captionStyle, backdrop })
//   stage.onPick = (layer) => {...}

export function createStage(root, { stage = {}, interactive = false, label = 'Outfit collage' } = {}) {
  const canvas = h('div', {
    class: 'stage',
    style: { aspectRatio: stage.aspectRatio || '3 / 4' },
    'data-edge': stage.cutoutEdge || 'sticker',
    role: 'img',
    'aria-label': label,
  });
  const backdrop = h('div', { class: 'stage__backdrop', 'aria-hidden': 'true' });
  const layersEl = h('div', { class: 'stage__layers' });
  const captionEl = h('p', { class: 'stage__caption', 'aria-hidden': 'true' });
  canvas.append(backdrop, layersEl, captionEl);
  root.append(canvas);

  const current = new Map(); // slot -> { el, img, layer }
  let hovered = null;
  const api = { el: canvas, onPick: null, render, highlight, layerAt };

  function placeStyle(p) {
    return {
      '--x': `${p.x}%`,
      '--y': `${p.y}%`,
      '--w': `${p.w}%`,
      '--r': `${p.r || 0}deg`,
    };
  }

  function makeLayer(layer) {
    const img = h('img', { src: layer.src, alt: '', draggable: 'false', decoding: 'async' });
    const el = h('div', { class: 'layer', dataset: { slot: layer.slot, id: layer.id, ...(layer.edge ? { edge: layer.edge } : {}) } }, img);
    applyPlacement(el, layer);
    if (interactive) primeAlpha(img);
    return { el, img, layer };
  }

  function applyPlacement(el, layer) {
    const vars = placeStyle(layer.placement);
    for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
    el.style.zIndex = layer.z;
  }

  function retire(entry, animate) {
    if (!animate) return entry.el.remove();
    entry.el.classList.add('is-leaving');
    entry.el.addEventListener('animationend', () => entry.el.remove(), { once: true });
    setTimeout(() => entry.el.remove(), 600); // safety net
  }

  function render({ layers = [], caption = '', captionStyle = 'corner', backdrop: bg = stage.background } = {}, { animate = true } = {}) {
    const motion = animate && !prefersReducedMotion();
    const incoming = new Map(layers.map((l) => [l.slot, l]));

    for (const [slot, entry] of current) {
      const next = incoming.get(slot);
      if (!next || next.id !== entry.layer.id || next.src !== entry.layer.src) {
        retire(entry, motion);
        current.delete(slot);
      } else {
        entry.layer = next;
        applyPlacement(entry.el, next); // placement may change between looks
      }
    }
    layers.forEach((layer, i) => {
      if (current.has(layer.slot)) return;
      const entry = makeLayer(layer);
      if (motion) {
        entry.el.classList.add('is-entering');
        entry.el.style.animationDelay = `${i * 45}ms`;
        entry.el.addEventListener('animationend', () => entry.el.classList.remove('is-entering'), { once: true });
      }
      layersEl.append(entry.el);
      current.set(layer.slot, entry);
    });

    captionEl.textContent = caption || '';
    captionEl.dataset.style = captionStyle;
    backdrop.style.backgroundImage = bg ? `url("${bg}")` : '';
    canvas.classList.toggle('has-backdrop', Boolean(bg));
  }

  // Topmost opaque layer under a viewport point.
  function layerAt(clientX, clientY) {
    const sorted = [...current.values()].sort((a, b) => b.layer.z - a.layer.z);
    for (const entry of sorted) {
      if (entry.el.classList.contains('is-leaving')) continue;
      const r = entry.img.getBoundingClientRect();
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) continue;
      if (isOpaqueAt(entry.img, (clientX - r.left) / r.width, (clientY - r.top) / r.height)) return entry.layer;
    }
    return null;
  }

  function highlight(slot, kind = 'is-selected') {
    for (const entry of current.values()) entry.el.classList.toggle(kind, entry.layer.slot === slot);
  }

  if (interactive) {
    canvas.addEventListener('pointermove', (e) => {
      const hit = layerAt(e.clientX, e.clientY);
      const slot = hit?.slot ?? null;
      if (slot === hovered) return;
      hovered = slot;
      canvas.classList.toggle('is-pointing', Boolean(hit));
      highlight(slot, 'is-hovered');
    });
    canvas.addEventListener('pointerleave', () => { hovered = null; highlight(null, 'is-hovered'); canvas.classList.remove('is-pointing'); });
    canvas.addEventListener('click', (e) => {
      const hit = layerAt(e.clientX, e.clientY);
      if (hit && api.onPick) api.onPick(hit);
    });
  }

  api.destroy = () => clear(root);
  return api;
}
