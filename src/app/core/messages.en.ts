import type { Genre } from '@/domain/types';
import type { Messages } from './messages.ro';

const genres: Record<Genre, string> = {
  manele: 'manele', pop: 'pop', rock: 'rock', indie: 'indie', metal: 'metal',
  hiphop: 'hip-hop', trap: 'trap', edm: 'EDM', techno: 'techno', house: 'house',
  dnb: 'drum and bass', jazz: 'jazz', soul: 'soul', folk: 'folk',
};

export const en: Messages = {
  nav: {
    home: 'Yey or Ney, home page',
    language: 'Language',
    listeningAs: 'Listening as',
    skip: 'Skip to content',
    failed: 'We could not save your choice. Try again.',
  },
  verdict: { go: 'Yey', maybe: 'Maybe', no: 'Ney' },
  forYou: {
    title: 'For You',
    goCount: (count, name) =>
      count === 0
        ? `No event is a clear Yey for ${name}.`
        : count === 1
          ? `One event is a Yey for ${name}.`
          : `${count} events are a Yey for ${name}.`,
    all: 'All',
    onlyGo: 'GO only',
    filter: 'Filter',
    view: 'View',
    list: 'List',
    map: 'Map',
    empty: 'No event reaches 70% for this taste.',
    showAll: 'Show all events',
    mapLabel: 'Event map',
    mapNote: 'Positions are approximate.',
  },
  event: {
    match: (score) => `${score}% match`,
    fictional: 'Demo event',
    fictionalNote: 'This event, its venue and its artists are invented for demos.',
    from: (price) => `from ${price}`,
    plusFees: '+ fees',
    noPrice: 'Price on site',
    moreArtists: (count) => `and ${count} more`,
    back: 'Back to For You',
    addToCalendar: 'Add to calendar',
    officialSite: 'Official site',
    lineup: 'Artists',
    planTitle: 'Your schedule',
    planNote: 'The artists that suit you best, with no overlaps.',
    planEmpty: 'No artist here reaches 40% for you.',
    missed: 'You miss these because they overlap',
    clash: (artist) => `at the same time as ${artist}`,
    fullSchedule: 'Full schedule',
    inPlan: 'In your schedule',
    noTimes: 'Set times are not announced yet. Your schedule appears here once the organiser publishes them.',
    partial: (date) =>
      `Partial line-up, checked on ${date}. Prices and artists can change, so check the official site.`,
    notFound: 'We could not find that page.',
    poster: (title) => `${title} poster`,
  },
  reason: {
    frequent: (artist) => `You often listen to ${artist}`,
    listed: (artist) => `${artist} is one of your artists`,
    similar: (artist, to) => `${artist} is similar to ${to}, who you listen to`,
    genre: (genre) => `You often listen to ${genres[genre]}`,
    none: 'Far from what you usually listen to',
  },
};
