// Premium Cinematic Anime Fantasy Card Back Renderer
// Supports 3 upgraded built-in backs (crimson, crystal, celestial) + custom uploaded Blob images with focal alignment

const BUILTIN_BACK_ART = {
  crimson: {
    img: 'assets/covers/cover-07-cards.jpg',
    frameClass: 'mystic-back-crimson'
  },
  crystal: {
    img: 'assets/covers/cover-09-lotus.jpg',
    frameClass: 'mystic-back-crystal'
  },
  celestial: {
    img: 'assets/covers/cover-10-rune.jpg',
    frameClass: 'mystic-back-celestial'
  }
};

export function renderCardBackMarkup(cardBack, resolvedBlobUrl = '') {
  const id = cardBack?.id || 'crimson';
  const fx = typeof cardBack?.focusX === 'number' ? cardBack.focusX : 50;
  const fy = typeof cardBack?.focusY === 'number' ? cardBack.focusY : 50;
  const builtin = BUILTIN_BACK_ART[id];
  const imgSrc = resolvedBlobUrl || builtin?.img || BUILTIN_BACK_ART.crimson.img;
  const frameClass = resolvedBlobUrl ? 'mystic-back-custom' : (builtin?.frameClass || 'mystic-back-crimson');

  return `
    <div class="mystic-back-art ${frameClass}">
      <img class="mystic-back-img" src="${imgSrc}" alt="" style="object-position:${fx}% ${fy}%;" loading="lazy" />
      <div class="mystic-back-filigree" aria-hidden="true"></div>
    </div>
  `;
}

export function renderTemplateSwitcherMini(activeTheme) {
  return `
    <div class="template-switcher fgw-mini-switcher" role="group" aria-label="Đổi giao diện">
      <button class="tpl-btn ${activeTheme === 'light' ? 'active' : ''}" data-fgw-theme="light" type="button" title="Modern Light" aria-label="Modern Light"></button>
      <button class="tpl-btn ${activeTheme === 'frozen' ? 'active' : ''}" data-fgw-theme="frozen" type="button" title="Crimson Eclipse" aria-label="Crimson Eclipse"></button>
      <button class="tpl-btn ${activeTheme === 'sand' ? 'active' : ''}" data-fgw-theme="sand" type="button" title="Desert Sand" aria-label="Desert Sand"></button>
    </div>
  `;
}
