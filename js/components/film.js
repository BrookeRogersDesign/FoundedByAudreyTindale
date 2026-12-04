import { h } from '../lib/dom.js';

// Full-bleed photo with a "Watch the video" button (V4 homepage, after Dress
// Me). content/site.json → film: 'poster' is the photo, 'link' is where the
// button goes. With an 'mp4' set, the button plays it on the page instead
// (sound and controls on).
export function mountFilm(root, { site }) {
  const film = site.film;
  if (!film?.poster) return root.remove();

  const poster = h('img', { class: 'film__poster', src: film.poster, alt: film.alt || '', loading: 'lazy', decoding: 'async' });
  if (film.focus) poster.style.objectPosition = film.focus;
  const label = film.label || 'Watch the video';
  const inner = [h('span', { class: 'film__icon', 'aria-hidden': 'true' }), h('span', {}, label)];

  let cta = null;
  if (film.mp4) {
    cta = h('button', { type: 'button', class: 'film__cta' }, inner);
    cta.addEventListener('click', () => {
      const video = h('video', { class: 'film__video', src: film.mp4, poster: film.poster, controls: true, playsinline: true, autoplay: true });
      root.replaceChildren(video);
      video.play().catch(() => {});
    });
  } else if (film.link) {
    cta = h('a', { class: 'film__cta', href: film.link, target: '_blank', rel: 'noopener' }, inner, h('span', { 'aria-hidden': 'true' }, '↗'));
  }
  root.append(poster, cta);
}
