import { h, prefersReducedMotion } from '../lib/dom.js';

// 01 Hero: full-bleed video, giant wordmark top-left (letters reveal on load),
// small notes bottom-left, statement bottom-right.
// Wide screens get the 1920x1080 cut, phones and tall screens the 1080x1920 cut
// (content/site.json → hero.video). The poster shows until the video plays.
export function mountHero(root, content) {
  const { hero } = content.site;
  const sources = hero.video || {};
  const portraitQuery = window.matchMedia('(max-aspect-ratio: 1/1)');

  const media = h('div', { class: 'hero__media' });
  const toggle = h('button', { class: 'hero__toggle', type: 'button', 'aria-pressed': 'false', hidden: true }, 'Pause');
  const collage = hero.collage;

  // append() writes a null as the text "null", so drop empty slots first.
  root.append(...[
    media,
    h('h1', { class: 'hero__wordmark', 'aria-label': hero.headline.replace(/\n/g, ' ') }, wordmark(hero.headline)),
    collage?.outfits
      ? h('div', { class: 'hero__outfits' }, h('img', { src: collage.outfits, alt: collage.alt || '', fetchpriority: 'high', decoding: 'async' }))
      : null,
    h('div', { class: 'hero__foot' },
      h('ul', { class: 'hero__notes' }, (hero.notes || []).map((n) => h('li', {}, n))),
      hero.statement ? h('p', { class: 'hero__statement' }, hero.statement) : null),
    toggle,
  ].filter(Boolean));

  // Letter-by-letter reveal, like a title card being set.
  requestAnimationFrame(() => root.classList.add('is-in'));

  // Collage hero (V4): paper background + Audrey's outfits, no video.
  if (collage) {
    root.classList.add('hero--collage');
    if (collage.background) root.style.backgroundImage = `url("${collage.background}")`;
    return;
  }

  let video = null;
  let userPaused = prefersReducedMotion();

  function build() {
    const cut = (portraitQuery.matches ? sources.portrait : sources.landscape) || sources.landscape || sources.portrait || {};
    media.replaceChildren();
    video = null;
    if (cut.mp4 || cut.webm) {
      video = h('video', {
        class: 'hero__fill', muted: true, loop: true, playsinline: true, preload: 'auto',
        poster: cut.poster || null, 'aria-hidden': 'true',
      },
        cut.webm ? h('source', { src: cut.webm, type: 'video/webm' }) : null,
        cut.mp4 ? h('source', { src: cut.mp4, type: 'video/mp4' }) : null);
      video.muted = true; // required for autoplay on iOS
      media.append(video);
      toggle.hidden = false;
      if (!userPaused) video.play().catch(() => {});
    } else if (cut.poster) {
      const img = h('img', { class: 'hero__fill', src: cut.poster, alt: '', fetchpriority: 'high', decoding: 'async' });
      // Until the real image is in place, fall back to the placeholder.
      if (sources.fallbackPoster) img.addEventListener('error', () => { img.src = sources.fallbackPoster; }, { once: true });
      media.append(img);
      toggle.hidden = true;
    }
    syncToggle();
  }

  function syncToggle() {
    toggle.textContent = userPaused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-pressed', String(userPaused));
  }

  toggle.addEventListener('click', () => {
    userPaused = !userPaused;
    if (video) userPaused ? video.pause() : video.play().catch(() => {});
    syncToggle();
  });

  new IntersectionObserver(([entry]) => {
    if (!video || userPaused) return;
    entry.isIntersecting ? video.play().catch(() => {}) : video.pause();
  }, { threshold: 0.1 }).observe(root);

  if (sources.focus) media.style.setProperty('--focus', sources.focus);
  portraitQuery.addEventListener('change', build);
  build();
}

// "Founded By\nAudrey Tindale" → lines of staggered letter spans.
function wordmark(text) {
  let i = 0;
  return text.split('\n').map((line) =>
    h('span', { class: 'hero__line', 'aria-hidden': 'true' },
      [...line].map((ch) => h('span', { class: 'hero__char', style: { '--i': i++ } }, ch === ' ' ? ' ' : ch))));
}
