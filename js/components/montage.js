import { h, clear, prefersReducedMotion } from '../lib/dom.js';
import { shopLinkAttrs } from '../lib/links.js';

// 03 Scroll-through photo montage. The section is N screens tall; inside it a
// sticky stage stays pinned while frames swap as you scroll. Left: rule +
// title + text. Bottom: numbered pager (click to jump).
// A frame can also be a Get the Look post ('look': id from get-the-look.json):
// its photo gets numbered dots and the right column lists the pieces.
export function mountMontage(root, { site, products, getTheLook }) {
  const { montage } = site;
  const looks = new Map((getTheLook?.looks || []).map((l) => [l.id, l]));
  const frames = (montage.frames || []).map((f) => (f.look && looks.has(f.look) ? { ...f, lookData: looks.get(f.look) } : f));
  if (!frames.length) return root.remove();

  root.style.setProperty('--frames', frames.length);

  // A frame shows a photo, or a video: an MP4 file ({ mp4, poster }) or a
  // TikTok embed ({ tiktok: "<video id>" }), cropped to fill the 4:5 frame.
  const num = (i) => String(i + 1).padStart(2, '0');
  const media = (f, i) => {
    const look = f.lookData;
    if (look) {
      // The photo is cropped to fill the frame ('cover'); dots ride on a box
      // the size of the whole photo so they stay on their pieces.
      const ratio = look.ratio || '4 / 5';
      const [rw, rh] = ratio.split('/').map(Number);
      return h('div', { class: 'montage__look', style: { '--r': rw / rh } },
        h('img', { src: look.image, alt: look.alt || look.title, loading: 'lazy', decoding: 'async' }),
        ...look.pieces.map((pc, j) => (pc.spot ? h('a', {
          class: 'gtl__dot', href: `#montage-piece-${j}`, dataset: { piece: j },
          style: { left: `${pc.spot.x}%`, top: `${pc.spot.y}%` },
          'aria-label': `${num(j)}: ${pc.label}`,
          onmouseenter: () => mark(j, true), onmouseleave: () => mark(j, false),
          onfocus: () => mark(j, true), onblur: () => mark(j, false),
        }, num(j)) : null)));
    }
    const v = f.video;
    if (v?.mp4) {
      const el = h('video', { src: v.mp4, poster: v.poster || f.image || null, muted: true, loop: true, playsinline: true, autoplay: !prefersReducedMotion(), preload: 'metadata', 'aria-label': f.alt || f.title });
      el.muted = true;
      return el;
    }
    if (v?.tiktok) {
      const q = new URLSearchParams({ autoplay: prefersReducedMotion() ? '0' : '1', loop: '1', controls: '0', progress_bar: '0', play_button: '0', volume_control: '0',
        fullscreen_button: '0', timestamp: '0', music_info: '0', description: '0', rel: '0', native_context_menu: '0', closed_caption: '0' });
      return h('iframe', { class: 'montage__embed', src: `https://www.tiktok.com/player/v1/${encodeURIComponent(v.tiktok)}?${q}`, title: f.alt || f.title,
        loading: 'lazy', allow: 'autoplay; encrypted-media; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin' });
    }
    return h('img', { src: f.image, alt: f.alt || f.title, loading: i === 0 ? 'eager' : 'lazy', decoding: 'async' });
  };
  const photos = frames.map((f, i) =>
    h('figure', { class: `montage__photo${f.video ? ' is-video' : ''}${f.lookData ? ' is-look' : ''}`, dataset: { i } }, media(f, i)));

  const title = h('h2', { class: 'montage__title' });
  const body = h('p', { class: 'montage__body' });
  // Each video frame links out to its TikTok; the section links to her profile.
  const watch = h('a', { class: 'montage__watch', target: '_blank', rel: 'noopener' }, 'Watch on TikTok ↗');
  const follow = montage.tiktok
    ? h('a', { class: 'montage__follow', href: montage.tiktok, target: '_blank', rel: 'noopener' }, `More of Audrey's world on TikTok ${montage.tiktokHandle || ''} ↗`.replace('  ', ' '))
    : null;
  const copy = h('div', { class: 'montage__copy', 'aria-live': 'polite' }, h('p', { class: 'eyebrow' }, montage.eyebrow || ''), h('span', { class: 'montage__rule', 'aria-hidden': 'true' }), title, body, watch, follow);

  const pager = h('ol', { class: 'montage__pager', 'aria-label': 'Montage frames' },
    frames.map((f, i) => h('li', {},
      h('button', { type: 'button', class: 'montage__step', onclick: () => jump(i) },
        h('span', { class: 'montage__num' }, String(i + 1).padStart(2, '0')),
        h('span', { class: 'montage__label' }, f.title)))));

  // Right-hand column, in the Get the Look style: numbered rows with a photo,
  // the piece, an Exact/Similar tag and a shop link. A Get the Look frame lists
  // the pieces with dots (the rest fold into 'Shop all N pieces'), plus a link
  // to the post's video; other frames list their 'items'.
  const shopList = h('ol', { class: 'gtl__pieces montage__items' });
  const shopTitle = h('p', { class: 'montage__shop-title' });
  const shopMore = h('div', { class: 'montage__more' });
  const shop = h('aside', { class: 'montage__shop', 'aria-label': 'Shop this frame' }, shopTitle, shopList, shopMore);
  function mark(j, on) {
    sticky.querySelectorAll(`.montage__photo.is-active [data-piece="${j}"], .montage__items [data-piece="${j}"]`).forEach((el) => el.classList.toggle('is-hot', on));
  }
  function row(p, j, { label, match, context }) {
    const inner = [
      h('span', { class: 'gtl__num' }, num(j)),
      h('span', { class: 'gtl__media' }, h('img', { src: p.image, alt: '', loading: 'lazy' })),
      h('span', { class: 'gtl__text' },
        h('span', { class: 'gtl__label' }, label,
          match ? h('span', { class: `gtl__match gtl__match--${match}` }, match === 'exact' ? 'Exact' : 'Similar') : null),
        h('span', { class: 'gtl__name' }, p.brand)),
      h('span', { class: 'gtl__shop' }, 'Shop ↗'),
    ];
    return h('li', { id: `montage-piece-${j}`, dataset: { piece: j }, style: { '--d': `${j * 70}ms` },
      onmouseenter: () => mark(j, true), onmouseleave: () => mark(j, false) },
      h('a', { class: 'gtl__piece', ...shopLinkAttrs(p, context) }, inner));
  }
  function renderShop(f) {
    clear(shopList);
    clear(shopMore);
    const look = f.lookData;
    if (look) {
      shopTitle.textContent = look.title;
      const all = look.pieces.filter((pc) => products?.get(pc.product));
      look.pieces.forEach((pc, j) => {
        const p = products?.get(pc.product);
        if (p && pc.spot) shopList.append(row(p, j, { label: pc.label, match: pc.match, context: `montage-look-${look.id}` }));
      });
      if (look.collection && all.length) shopMore.append(h('a', { class: 'montage__more-link', href: look.collection, target: '_blank', rel: 'sponsored noopener' }, `Shop all ${all.length} pieces in the look ↗`));
      if (look.video) shopMore.append(h('a', { class: 'montage__more-link', href: look.video, target: '_blank', rel: 'noopener' }, 'Watch the video ↗'));
      shop.hidden = !shopList.children.length;
      return;
    }
    const items = (f.items || []).map((id) => products?.get(id)).filter(Boolean);
    shop.hidden = !items.length;
    shopTitle.textContent = f.itemsTitle || (f.video ? 'Shop the video' : 'Shop the photo');
    items.forEach((p, j) => shopList.append(row(p, j, { label: p.name, context: `montage-${f.title}` })));
  }

  const sticky = h('div', { class: 'montage__sticky' },
    h('div', { class: 'montage__frame' }, photos), copy, shop, pager);
  root.append(sticky);

  // Videos loop forever. TikTok's player reports its state by postMessage; when
  // a clip ends (state 0) or gets paused by the player, send it back to the
  // start and play again. MP4 frames use the native loop and resume on view.
  const embeds = [...sticky.querySelectorAll('.montage__embed')];
  const tell = (frame, type, value) => frame.contentWindow?.postMessage({ 'x-tiktok-player': true, type, ...(value !== undefined ? { value } : {}) }, '*');
  addEventListener('message', (e) => {
    if (!/tiktok\.com$/.test(new URL(e.origin).hostname) || !e.data?.['x-tiktok-player']) return;
    const frame = embeds.find((f) => f.contentWindow === e.source);
    if (!frame || prefersReducedMotion()) return;
    if (e.data.type === 'onPlayerReady') { tell(frame, 'mute'); tell(frame, 'play'); }
    if (e.data.type === 'onStateChange' && e.data.value === 0) { tell(frame, 'seekTo', 0); tell(frame, 'play'); }
  });
  const videos = [...sticky.querySelectorAll('video')];
  new IntersectionObserver(([entry]) => {
    if (prefersReducedMotion()) return;
    videos.forEach((v) => (entry.isIntersecting ? v.play().catch(() => {}) : v.pause()));
    if (entry.isIntersecting) embeds.forEach((f) => tell(f, 'play'));
  }, { threshold: 0.1 }).observe(root);

  let active = -1;
  function setActive(i) {
    if (i === active) return;
    const dir = i > active ? 1 : -1;
    active = i;
    photos.forEach((p, j) => {
      p.classList.toggle('is-active', j === i);
      p.classList.toggle('is-past', j < i);
      p.style.setProperty('--dir', dir);
    });
    pager.querySelectorAll('.montage__step').forEach((b, j) => b.setAttribute('aria-current', j === i ? 'step' : 'false'));
    copy.classList.remove('is-swap');
    void copy.offsetWidth; // restart the text transition
    copy.classList.add('is-swap');
    title.textContent = frames[i].title;
    body.textContent = frames[i].body || '';
    const src = frames[i].video?.source || (frames[i].video?.tiktok && montage.tiktok ? `${montage.tiktok}/video/${frames[i].video.tiktok}` : '');
    watch.hidden = !src;
    if (src) watch.href = src;
    renderShop(frames[i]);
  }

  function progress() {
    const r = root.getBoundingClientRect();
    const travel = r.height - innerHeight;
    return travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
  }

  function jump(i) {
    const top = root.getBoundingClientRect().top + scrollY;
    const travel = root.offsetHeight - innerHeight;
    scrollTo({ top: top + (travel * (i + 0.5)) / frames.length, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  let ticking = false;
  const update = () => {
    ticking = false;
    const p = progress();
    setActive(Math.min(frames.length - 1, Math.floor(p * frames.length)));
    root.style.setProperty('--p', p.toFixed(4));
  };
  // ?montage=N shows frame N on its own, one screen tall and not pinned
  // (used for full-page screenshots of the design boards).
  const still = Number(new URLSearchParams(location.search).get('montage'));
  if (still >= 1 && still <= frames.length) {
    root.classList.add('is-still');
    setActive(still - 1);
    return;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}
