import { computed, inject } from '@angular/core';
import type { Night, Travel } from '@/domain/taste';
import { I18n } from './i18n';

// Separat de messages.*, ca textele chestionarului să se încarce doar odată cu el.
const points = (count: number) => (count === 1 ? 'un punct' : count < 20 ? `${count} puncte` : `${count} de puncte`);

const ro = {
  balance: (count: number) => `Ai ${points(count)}`,
  prize: (count: number) => `+${count} pentru răspunsul tău`,
  paid: 'Puncte deja primite',
  prizeNote: 'Punctele se strâng în coduri de reducere la bilete.',
  skip: 'Sari peste',
  next: 'Continuă',
  finish: 'Vezi scorurile mele',
  saving: 'Se salvează…',
  failed: 'Nu am putut salva. Încearcă din nou.',
  kindsTitle: 'La ce ieși din casă?',
  kindsLead: 'Bifează tot ce îți place. Evenimentele din genurile alese urcă în listă chiar dacă nu le știi încă artiștii.',
  groups: { music: 'Muzică', stage: 'Scenă', sport: 'Sport' },
  connectTitle: 'Sau adu-ți artiștii dintr-un cont de muzică',
  artistsTitle: 'Pe cine ai merge să vezi?',
  artistsLead: 'Artiști, comedianți, actori și echipe din ce ai bifat. Alege cel puțin trei.',
  needThree: 'Alege cel puțin trei sau niciunul.',
  favouritesEmpty: 'Nu ai ales încă pe nimeni. Te poți întoarce la pasul dinainte.',
  nightsTitle: 'Cum arată seara ta ideală?',
  nightsLead: 'Poți alege mai multe. Serile de felul acesta primesc câteva puncte în plus la scor, celelalte câteva în minus.',
  nights: {
    festival: ['Festival', 'Mai multe scene, de dimineața până noaptea'],
    club: ['Club', 'DJ, lumini și dans până târziu'],
    concert: ['Concert', 'O trupă sau un artist, live'],
    seated: ['Sală cu scaune', 'Stand-up, teatru, spectacole'],
  } satisfies Record<Night, [string, string]>,
  plansTitle: 'Cât de departe și cu ce buget?',
  plansLead: 'Evenimentele prea departe sau peste buget coboară în listă și îți spunem de ce.',
  city: 'Orașul tău',
  noCity: 'Nu spun',
  travel: 'Cât de departe mergi',
  travels: { local: 'Doar în orașul meu', near: 'Câteva ore de drum', far: 'Oriunde în țară' } satisfies Record<Travel, string>,
  travelNeedsCity: 'Ca să socotim drumul avem nevoie de oraș.',
  budget: 'Cât dai cel mult pe un bilet',
  budgets: (lei: number) => (lei ? `până la ${lei} lei` : 'Nu contează'),
};

type QuizTexts = typeof ro;

const en: QuizTexts = {
  balance: (count) => `You have ${count === 1 ? '1 point' : `${count} points`}`,
  prize: (count) => `+${count} for your answer`,
  paid: 'Points already collected',
  prizeNote: 'Points add up to ticket discount codes.',
  skip: 'Skip',
  next: 'Continue',
  finish: 'See my scores',
  saving: 'Saving…',
  failed: 'Could not save. Try again.',
  kindsTitle: 'What gets you out of the house?',
  kindsLead: 'Tick everything you like. Events in these genres move up your list even if you do not know the artists yet.',
  groups: { music: 'Music', stage: 'Stage', sport: 'Sport' },
  connectTitle: 'Or bring your artists from a music account',
  artistsTitle: 'Who would you go to see?',
  artistsLead: 'Artists, comedians, actors and teams from what you ticked. Choose at least three.',
  needThree: 'Choose at least three, or none.',
  favouritesEmpty: 'You have not chosen anyone yet. You can go back one step.',
  nightsTitle: 'What does your ideal night look like?',
  nightsLead: 'You can choose several. Nights like these get a few extra points in your score, the others a few less.',
  nights: {
    festival: ['Festival', 'Several stages, from morning until late'],
    club: ['Club', 'DJs, lights and dancing until late'],
    concert: ['Concert', 'One band or artist, live'],
    seated: ['Seated hall', 'Stand-up, theatre, shows'],
  },
  plansTitle: 'How far, and on what budget?',
  plansLead: 'Events too far away or above your budget move down the list, and we tell you why.',
  city: 'Your city',
  noCity: 'Rather not say',
  travel: 'How far you travel',
  travels: { local: 'Only in my city', near: 'A few hours away', far: 'Anywhere in the country' },
  travelNeedsCity: 'We need your city to work out the distance.',
  budget: 'The most you pay for a ticket',
  budgets: (lei) => (lei ? `up to ${lei} lei` : 'It does not matter'),
};

export function quizTexts() {
  const i18n = inject(I18n);
  return computed(() => (i18n.locale() === 'en' ? en : ro));
}
