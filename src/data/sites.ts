import type { Site } from '@/domain/live';

/** Incinte desenate de mână, ca și cum le-ar fi desenat organizatorul în Event Builder. */
export const SITES: Readonly<Record<string, Site>> = {
  // Plaja din Costinești: scena mare spre mare, scena mică spre sat.
  'nibiru-live': {
    perimeter: [
      { lat: 43.9506, lng: 28.6331 }, { lat: 43.9509, lng: 28.6352 }, { lat: 43.9502, lng: 28.6368 }, { lat: 43.9488, lng: 28.6372 },
      { lat: 43.9474, lng: 28.6366 }, { lat: 43.9468, lng: 28.6347 }, { lat: 43.9473, lng: 28.6329 }, { lat: 43.949, lng: 28.6322 },
    ],
    zones: [
      { name: 'Beach Stage', kind: 'stage', lat: 43.9491, lng: 28.6362 },
      { name: 'Nibiru Stage', kind: 'stage', lat: 43.9479, lng: 28.6338 },
      { name: 'Intrare', kind: 'entrance', lat: 43.9497, lng: 28.6327 },
      { name: 'Bar', kind: 'bar', lat: 43.9496, lng: 28.6348 },
      { name: 'Food court', kind: 'food', lat: 43.9484, lng: 28.635 },
      { name: 'Toalete', kind: 'toilets', lat: 43.9474, lng: 28.6352 },
      { name: 'Prim ajutor', kind: 'aid', lat: 43.9502, lng: 28.634 },
    ],
  },
};
