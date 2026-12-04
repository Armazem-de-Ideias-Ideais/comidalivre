// SVG paths for category icons (24x24 grid, stroked). Drawn for the approved identity
// (see docs/DESIGN_SYSTEM.md). Keys match categories.icon in the database.
export const ICONS: Record<string, string> = {
  tree: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6"/>',
  leaf: '<path d="M5 19C5 10 11 5 19 5c0 8-5 14-14 14z"/><path d="M5 19l8-8"/>',
  vine: '<circle cx="9" cy="15" r="3"/><circle cx="15" cy="15" r="3"/><circle cx="12" cy="10" r="3"/><path d="M12 7c0-2 1-3 3-4"/>',
  nut: '<path d="M12 4c4 0 6 3 6 7s-3 9-6 9-6-5-6-9 2-7 6-7z"/><path d="M7 9h10"/>',
  cactus: '<path d="M10 21V6a2 2 0 0 1 4 0v15"/><path d="M14 12h3a2 2 0 0 0 2-2V8"/><path d="M10 14H7a2 2 0 0 1-2-2v-2"/>',
  mushroom: '<path d="M4 12a8 8 0 0 1 16 0z"/><path d="M10 12v7h4v-7"/>',
  sprout: '<path d="M4 20h16"/><path d="M8 20v-6"/><path d="M8 14c-3 0-4-2-4-4 3 0 4 2 4 4z"/><path d="M16 20v-8"/><path d="M16 12c3 0 4-2 4-4-3 0-4 2-4 4z"/>',
  orchard: '<circle cx="8" cy="9" r="4"/><circle cx="16" cy="9" r="4"/><path d="M8 13v7M16 13v7"/>',
  forest: '<path d="M12 3l6 9H6z"/><path d="M12 9l7 9H5z"/><path d="M12 18v3"/>',
  flower: '<circle cx="12" cy="8" r="3"/><path d="M12 11v10"/><path d="M12 17c-3 0-5-2-5-4 3 0 5 2 5 4z"/>',
  herb: '<path d="M12 21V5"/><path d="M12 9c-3 0-5-2-5-4 3 0 5 2 5 4z"/><path d="M12 14c3 0 5-2 5-4-3 0-5 2-5 4z"/>',
  basket: '<path d="M4 10h16l-2 9H6z"/><path d="M8 10l4-6 4 6"/>',
  hand: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 3v8M9 8l3 3 3-3"/>',
  field: '<path d="M12 21V9"/><path d="M12 9c-2-2-2-4 0-6 2 2 2 4 0 6z"/><path d="M12 14c-3-1-4-3-4-5 3 1 4 3 4 5z"/><path d="M12 14c3-1 4-3 4-5-3 1-4 3-4 5z"/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 3c0 2 2 2 2 4M14 3c0 2 2 2 2 4"/>',
  fridge: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6v2M9 13v3"/>',
  boxes: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  seed: '<ellipse cx="9" cy="12" rx="3" ry="5"/><ellipse cx="16" cy="11" rx="2.5" ry="4"/>',
  seedling: '<path d="M12 21v-8"/><path d="M12 13c0-4-3-6-7-6 0 4 3 6 7 6z"/><path d="M12 11c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  toilet: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="9" r="2"/><path d="M9 17v-3a3 3 0 0 1 6 0v3"/>',
}

// UI icons
export const UI: Record<string, string> = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  route: '<path d="M5 19l14-7L5 5l3 7z"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  warn: '<path d="M12 3l9 17H3z"/><path d="M12 10v4M12 17v.5"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 7l2-3h4l2 3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
}

export function svgIcon(paths: string, size = 18, color = '#FFFFFF', strokeWidth = 2.2): string {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
}
