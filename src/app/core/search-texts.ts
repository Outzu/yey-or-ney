import { computed, inject } from '@angular/core';
import { I18n } from './i18n';

// Separat de messages.*, ca textele filtrelor și ale hărții să se încarce doar cu paginile lor.
const plural = new Intl.PluralRules('ro');

const ro = {
  results: (count: number) =>
    count === 0 ? 'Niciun eveniment' : count === 1 ? 'Un eveniment' : `${count} ${plural.select(count) === 'few' ? '' : 'de '}evenimente`,
  clear: 'Șterge filtrele',
  trending: 'În tendințe',
  trendingNote: 'Selecția noastră, apoi evenimentele reale cele mai discutate în feed.',
  filters: 'Filtre',
  when: 'Când',
  any: 'Toate',
  weekend: 'Weekendul acesta',
  month: 'Luna aceasta',
  quarter: 'Următoarele 3 luni',
  summer: (year: number) => `Vara ${year}`,
  from: 'De la',
  to: 'Până la',
  genre: 'Gen',
  anyGenre: 'Orice gen',
  city: 'Oraș',
  anyCity: 'Orice oraș',
  past: 'Include evenimente trecute',
  apply: 'Aplică',
  view: 'Vizualizare',
  list: 'Listă',
  map: 'Hartă',
  mapLabel: 'Harta evenimentelor',
  signIn: 'Intră în cont și răspunde la câteva întrebări, ca să vezi cât ți se potrivește fiecare eveniment.',
  mapNote: 'Pozițiile sunt aproximative.',
  open: 'Vezi evenimentul →',
};

const en: typeof ro = {
  results: (count) => (count === 0 ? 'No events' : count === 1 ? 'One event' : `${count} events`),
  clear: 'Clear filters',
  trending: 'Trending',
  trendingNote: 'Our picks, then the real events most talked about in the feed.',
  filters: 'Filters',
  when: 'When',
  any: 'All',
  weekend: 'This weekend',
  month: 'This month',
  quarter: 'Next 3 months',
  summer: (year) => `Summer ${year}`,
  from: 'From',
  to: 'To',
  genre: 'Genre',
  anyGenre: 'Any genre',
  city: 'City',
  anyCity: 'Any city',
  past: 'Include past events',
  apply: 'Apply',
  view: 'View',
  list: 'List',
  map: 'Map',
  mapLabel: 'Event map',
  signIn: 'Sign in and answer a few questions to see how well each event suits you.',
  mapNote: 'Positions are approximate.',
  open: 'See the event →',
};

export function searchTexts() {
  const i18n = inject(I18n);
  return computed(() => (i18n.locale() === 'en' ? en : ro));
}
