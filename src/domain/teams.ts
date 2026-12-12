/**
 * Echipele din Superliga, sezonul 2026–2027, în ordinea numelui. Numele stau în catalog (src/data/artists.ts).
 *
 * Pentru demo arătăm siglele reale (public/teams, luate de pe Wikipedia la 192 px). Sunt mărci ale cluburilor:
 * doar Dinamo, FCSB și UTA sunt libere pe Wikimedia Commons, restul sunt acolo „fair use”. Înainte de lansare
 * e nevoie de acordul cluburilor; cu REAL_CRESTS pe false revin scuturile desenate de noi, în culorile fiecăruia.
 */
export const REAL_CRESTS = true;
export type BadgePattern = 'stripes' | 'halves' | 'sash' | 'band' | 'plain';

export interface TeamBadge {
  short: string;
  main: string;
  second: string;
  pattern: BadgePattern;
}

export const TEAMS = {
  'arges-pitesti': { short: 'FCA', main: '#5b2a86', second: '#ffffff', pattern: 'sash' },
  'botosani': { short: 'BT', main: '#d3202c', second: '#ffffff', pattern: 'band' },
  'cfr-cluj': { short: 'CFR', main: '#780000', second: '#ffffff', pattern: 'halves' },
  'corvinul-hunedoara': { short: 'COR', main: '#3f9fe0', second: '#ffffff', pattern: 'stripes' },
  'csikszereda': { short: 'CSÍ', main: '#e62224', second: '#111111', pattern: 'stripes' },
  'dinamo-bucuresti': { short: 'DIN', main: '#d4121a', second: '#ffffff', pattern: 'plain' },
  'farul-constanta': { short: 'FAR', main: '#123f9c', second: '#ffffff', pattern: 'stripes' },
  'fcsb': { short: 'FCSB', main: '#d4121a', second: '#0b3b8f', pattern: 'halves' },
  'otelul-galati': { short: 'OȚE', main: '#10106b', second: '#d3202c', pattern: 'band' },
  'petrolul-ploiesti': { short: 'PET', main: '#f7d417', second: '#12307d', pattern: 'sash' },
  'rapid-bucuresti': { short: 'RAP', main: '#843037', second: '#ffffff', pattern: 'band' },
  'sepsi-osk': { short: 'OSK', main: '#d3202c', second: '#ffffff', pattern: 'stripes' },
  'universitatea-cluj': { short: 'U', main: '#111111', second: '#ffffff', pattern: 'halves' },
  'universitatea-craiova': { short: 'UCV', main: '#0b4ea2', second: '#ffffff', pattern: 'plain' },
  'uta-arad': { short: 'UTA', main: '#d3202c', second: '#ffffff', pattern: 'halves' },
  'voluntari': { short: 'VOL', main: '#4d9be6', second: '#dbaf2d', pattern: 'sash' },
} as const satisfies Record<string, TeamBadge>;

export type TeamId = keyof typeof TEAMS;
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];
export const isTeam = (id: unknown): id is TeamId => typeof id === 'string' && Object.hasOwn(TEAMS, id);
