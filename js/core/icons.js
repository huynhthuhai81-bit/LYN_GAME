// Bespoke SVG Wordmark & Luxury Anime UI Icon System for LYN GAME
export const ICONS = {
  // Bespoke LYN GAME Emblem + Sharp Anime Wordmark
  brandWordmark: `<svg height="32" viewBox="0 0 186 36" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="lynBladeGrad" x1="0" y1="0" x2="186" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f7fbff"/>
        <stop offset="52%" stop-color="#dfbe78"/>
        <stop offset="100%" stop-color="#7ce8ff"/>
      </linearGradient>
      <linearGradient id="lynCrestGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#7ce8ff"/>
        <stop offset="50%" stop-color="#dfbe78"/>
        <stop offset="100%" stop-color="#9e1b3c"/>
      </linearGradient>
    </defs>
    <!-- Sharp Diamond / Blade Crest -->
    <path d="M18 3L23.2 12.8L33 18L23.2 23.2L18 33L12.8 23.2L3 18L12.8 12.8L18 3Z" stroke="url(#lynCrestGrad)" stroke-width="1.6" stroke-linejoin="miter"/>
    <path d="M18 8.5L21 15L27.5 18L21 21L18 27.5L15 21L8.5 18L15 15L18 8.5Z" fill="url(#lynCrestGrad)" fill-opacity="0.24"/>
    <path d="M11 25L25 11" stroke="#f7fbff" stroke-width="1.35" stroke-linecap="round"/>
    <!-- Custom Styled Wordmark -->
    <text x="44" y="24.5" fill="url(#lynBladeGrad)" font-family="'Barlow Condensed', sans-serif" font-weight="700" font-size="24" letter-spacing="3.2">LYN</text>
    <path d="M88 26.5L95 9.5" stroke="#9e1b3c" stroke-width="1.6" stroke-linecap="round"/>
    <text x="101" y="24.5" fill="#f5f8fc" font-family="'Barlow Condensed', sans-serif" font-weight="600" font-size="22.5" letter-spacing="2.8">GAME</text>
  </svg>`,

  // 3 Refined Bespoke Template Switcher Icons
  themeSun: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.22"/>
    <path d="M12 2.5V5.2M12 18.8V21.5M5.28 5.28L7.2 7.2M16.8 16.8L18.72 18.72M2.5 12H5.2M18.8 12H21.5M5.28 18.72L7.2 16.8M16.8 7.2L18.72 5.28"/>
  </svg>`,

  themeSword: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20.5 3.5L15.2 4.8L8.8 11.2L12.8 15.2L19.2 8.8L20.5 3.5Z" fill="currentColor" fill-opacity="0.2"/>
    <path d="M20.5 3.5L10.2 13.8"/>
    <path d="M7.2 10.6L13.4 16.8"/>
    <path d="M9.6 14.4L5.6 18.4"/>
    <path d="M4.2 19.8L6 18" stroke-width="2.1"/>
  </svg>`,

  themeGourd: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10.4 3H13.6V5.1H10.4V3Z" fill="currentColor" fill-opacity="0.32"/>
    <path d="M12 5.1C9.5 5.1 8.1 6.7 8.3 8.8C8.5 10.1 9.5 11 10.1 11.6C8.1 12.6 6.7 14.5 6.7 16.7C6.7 19.4 9 21 12 21C15 21 17.3 19.4 17.3 16.7C17.3 14.5 15.9 12.6 13.9 11.6C14.5 11 15.5 10.1 15.7 8.8C15.9 6.7 14.5 5.1 12 5.1Z" fill="currentColor" fill-opacity="0.16"/>
    <path d="M9.1 11.6H14.9"/>
    <path d="M9.5 16.2C10.3 15.5 11.2 15.2 12 15.2C12.8 15.2 13.7 15.5 14.5 16.2" stroke-opacity="0.65"/>
  </svg>`,

  // Action & Navigation Icons
  play: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5L19.5 12L6.5 19.5V4.5Z"/></svg>`,
  edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  heart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  heartFill: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
  more: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>`,
  plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  search: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.8-3.8"/></svg>`,
  sparkles: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.8 5.2L5 10l5.2 1.8L12 17l1.8-5.2L19 10l-5.2-1.8L12 3Z"/></svg>`,
  sparklesOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.5 6.8L12 3l1.8 5.2L19 10l-3.8 1.3"/></svg>`,
  backup: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  copy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  arrowUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`,
  arrowDown: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  arrowLeft: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`,
  fullscreen: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`,
  pause: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
  reset: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
  volumeOn: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  volumeOff: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`,
  check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  shuffle: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/></svg>`
};
