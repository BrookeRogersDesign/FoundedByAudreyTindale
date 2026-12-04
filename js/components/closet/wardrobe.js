// Pure wardrobe logic: no DOM. Holds what is worn, applies compatibility
// rules, and serialises the outfit to the URL so any look can be shared.
//
// Compatibility rules:
//  - one item per slot
//  - an item with `occupies: [...]` (a dress) clears those slots, and is
//    itself removed when something is put back into one of them
//  - `incompatibleWith: [ids]` on a product removes those specific pieces
//  - removing an item restores the look's own pieces into any slots it
//    had been occupying

export function createWardrobe({ slots, looks, products, heads }) {
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const listeners = new Set();

  let state = { lookIndex: 0, worn: {}, selected: null, customized: false };

  const get = (id) => products.get(id) || heads.get(id);
  const look = () => looks[state.lookIndex];
  const emit = (change) => listeners.forEach((fn) => fn(state, change));
  const set = (patch, change) => { state = { ...state, ...patch }; emit(change); };

  function lookOutfit(index) {
    const l = looks[index];
    return { head: l.head, ...l.items };
  }

  function wearLook(index) {
    const i = ((index % looks.length) + looks.length) % looks.length;
    set({ lookIndex: i, worn: lookOutfit(i), selected: null, customized: false }, { type: 'look' });
  }

  function resolveConflicts(worn, item) {
    const next = { ...worn };
    const blocked = new Set([item.slot, ...(item.occupies || [])]);
    for (const [slot, id] of Object.entries(next)) {
      if (!id || slot === item.slot) continue;
      const other = get(id);
      if (!other) continue;
      const clash =
        blocked.has(slot) ||
        (other.occupies || []).includes(item.slot) ||
        (item.incompatibleWith || []).includes(id) ||
        (other.incompatibleWith || []).includes(item.id);
      if (clash) {
        delete next[slot];
        // Refill slots the removed piece had been covering, from the look.
        for (const freed of other.occupies || []) {
          if (!next[freed] && !blocked.has(freed) && look().items[freed]) next[freed] = look().items[freed];
        }
      }
    }
    next[item.slot] = item.id;
    return next;
  }

  function wear(id) {
    const item = get(id);
    if (!item?.slot) return;
    if (state.worn[item.slot] === id) return select(id);
    set({ worn: resolveConflicts(state.worn, item), selected: id, customized: true },
      { type: 'wear', slot: item.slot, id });
  }

  function remove(slotId) {
    const slot = slotById.get(slotId);
    const id = state.worn[slotId];
    if (!slot?.optional || !id) return;
    const next = { ...state.worn };
    delete next[slotId];
    for (const freed of get(id)?.occupies || []) {
      if (!next[freed] && look().items[freed]) next[freed] = look().items[freed];
    }
    set({ worn: next, selected: state.selected === id ? null : state.selected, customized: true },
      { type: 'remove', slot: slotId, id });
  }

  function select(id) {
    set({ selected: id }, { type: 'select', id });
  }

  // "Surprise me": random but valid outfit.
  function shuffle() {
    const pick = (slot) => {
      const options = [...products.values()].filter((p) => p.slot === slot);
      return options[Math.floor(Math.random() * options.length)]?.id;
    };
    const worn = { head: [...heads.keys()][Math.floor(Math.random() * heads.size)] };
    if (Math.random() < 0.3 && pick('dress')) worn.dress = pick('dress');
    else { worn.top = pick('top'); worn.bottom = pick('bottom'); }
    for (const slot of ['shoes', 'bag', 'earrings', 'outerwear']) {
      if (slot === 'outerwear' && Math.random() < 0.6) continue;
      const id = pick(slot);
      if (id) worn[slot] = id;
    }
    set({ worn, selected: null, customized: true }, { type: 'shuffle' });
  }

  // --- URL sharing: #closet/<look>?top=id&bottom=id ------------------------
  function toHash() {
    const l = look();
    if (!state.customized) return `#closet/${l.id}`;
    const params = new URLSearchParams();
    for (const s of slots) if (state.worn[s.id]) params.set(s.id, state.worn[s.id]);
    return `#closet/${l.id}?${params}`;
  }

  function fromHash(hash) {
    const match = /^#closet\/([^?]+)(?:\?(.*))?$/.exec(hash || '');
    if (!match) return false;
    const index = looks.findIndex((l) => l.id === match[1]);
    if (index < 0) return false;
    if (!match[2]) { wearLook(index); return true; }
    const worn = {};
    for (const [slot, id] of new URLSearchParams(match[2])) {
      if (get(id)?.slot === slot) worn[slot] = id;
    }
    if (!worn.head) worn.head = looks[index].head;
    set({ lookIndex: index, worn, selected: null, customized: true }, { type: 'restore' });
    return true;
  }

  return {
    get state() { return state; },
    get look() { return look(); },
    get: get,
    looks, slots, slotById,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    wearLook, next: () => wearLook(state.lookIndex + 1), prev: () => wearLook(state.lookIndex - 1),
    wear, remove, select, shuffle, reset: () => wearLook(state.lookIndex),
    toHash, fromHash,
    // Seam for future features (saved looks, personal wardrobes):
    snapshot: () => ({ look: look().id, worn: { ...state.worn } }),
  };
}

// Builds the list of positioned layers for the stage from a "worn" map.
// Shared by the closet and the hero montage.
export function composeLayers({ worn, look, slots, get }) {
  const head = get(worn.head);
  return slots
    .filter((slot) => worn[slot.id])
    .map((slot) => {
      const item = get(worn[slot.id]);
      if (!item) return null;
      const src = item.cutout?.src || item.src;
      if (!src) return null;
      const placement = {
        x: 50, y: 0, w: 30, r: 0,
        ...slot.placement,
        ...(item.cutout?.placement || {}),
        ...(head?.placements?.[slot.id] || {}),
        ...(look?.placements?.[slot.id] || {}),
      };
      return {
        slot: slot.id,
        id: item.id,
        src,
        alt: item.alt || `${item.name}${item.brand ? ` by ${item.brand}` : ''}`,
        z: placement.z ?? slot.z, // a placement may restack a piece (boots over a long hem)
        edge: item.cutout?.edge || null, // 'none' = no white sticker outline (matches the Figma collage)
        placement,
      };
    })
    .filter(Boolean);
}
