import { loadContent } from './lib/content.js';
import { initOutboundTracking } from './lib/links.js';
import { mountHero } from './components/hero.js';
import { mountCloset } from './components/closet/closet.js';
import { mountNav, mountAbout, mountWeeklyEdit, mountCommunity, mountFooter, mountContact, mountLooks, mountStylist } from './components/sections.js';
import { mountMontage } from './components/montage.js';
import { mountFilm } from './components/film.js';
import { mountGallery } from './components/gallery.js';
import { mountGetTheLook } from './components/get-the-look.js';

// One entry point for every page. Each page's HTML declares the sections it
// has with data-mount="..."; anything not on the page is simply skipped.
const MOUNTS = {
  hero: mountHero,
  nav: mountNav,
  about: mountAbout,
  montage: mountMontage,
  closet: mountCloset,
  film: mountFilm,
  edit: mountWeeklyEdit,
  getthelook: mountGetTheLook,
  community: mountCommunity,
  gallery: mountGallery,
  footer: mountFooter,
  contact: mountContact,
  looks: mountLooks,
  stylist: mountStylist,
};

try {
  const content = await loadContent();
  const page = document.body.dataset.page || 'home';
  if (page === 'home') document.title = `${content.site.brand.name} | ${content.site.brand.tagline}`;
  for (const [name, mount] of Object.entries(MOUNTS)) {
    const el = document.querySelector(`[data-mount="${name}"]`);
    if (el) mount(el, content);
  }
  initOutboundTracking(content.products);
  document.documentElement.classList.add('is-ready');
} catch (err) {
  console.error(err);
  document.body.insertAdjacentHTML('afterbegin',
    `<p class="load-error">Content failed to load. Serve this folder over http (see README), not file://.</p>`);
}
