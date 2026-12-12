import type * as Leaflet from 'leaflet';

/** Leaflet are nevoie de window, deci se încarcă doar în browser, la cerere. */
export async function loadLeaflet(): Promise<typeof Leaflet> {
  const module = await import('leaflet');
  return (module as unknown as { default?: typeof Leaflet }).default ?? module;
}

export function addTiles(L: typeof Leaflet, map: Leaflet.Map) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}

/** Pentru textele puse în pictogramele Leaflet, care se dau ca HTML. */
export const esc = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
