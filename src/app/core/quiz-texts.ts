import { computed, inject } from '@angular/core';
import type { Night, Question, Travel } from '@/domain/taste';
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
  connectTitle: 'Îți conectezi muzica?',
  connectLead: 'Găsim singuri artiștii pe care îi asculți și răspunzi mai repede la restul. Poți sări peste.',
  connectFound: 'Îi găsești deja bifați la întrebările următoare.',
  teamTitle: 'Cu ce echipă ții?',
  teamLead: 'Toate echipele din Superligă. Meciurile echipei tale urcă în listă.',
  noTeam: 'Nu țin cu nicio echipă',
  badgeNote: 'Siglele aparțin cluburilor și apar aici doar ca să-ți recunoști echipa. Aplicația e un demo, fără legătură cu ele.',
  yes: 'Da',
  no: 'Nu',
  ask: {
    manele: ['Asculți manele?', 'Pe cine asculți?'],
    rock: ['Asculți rock sau metal?', 'Ce trupe îți plac?'],
    hiphop: ['Asculți hip-hop sau trap?', 'Pe cine asculți?'],
    electronic: ['Dansezi pe muzică electronică?', 'Ce DJ ai merge să vezi?'],
    pop: ['Asculți pop?', 'Pe cine asculți?'],
    jazz: ['Asculți jazz, soul sau folk?', 'Pe cine asculți?'],
    standup: ['Îți place stand-up-ul?', 'Ce comedianți ai merge să vezi?'],
    theatre: ['Mergi la teatru?', 'Ce actori ai merge să vezi?'],
  } satisfies Record<Question, [string, string]>,
  askLead: 'Dacă spui nu, nu îți mai recomandăm așa ceva.',
  which: 'Ce anume?',
  pickNote: 'Bifează câți vrei, sau niciunul.',
  moreForCoins: (left: number, coins: number) => `Încă ${left === 1 ? 'unul' : left} pentru +${coins}`,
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
  connectTitle: 'Connect your music?',
  connectLead: 'We find the artists you listen to, so the rest goes faster. You can skip this.',
  connectFound: 'They are already ticked in the next questions.',
  teamTitle: 'Which team do you support?',
  teamLead: 'All the Romanian Superliga teams. Your team’s matches move up your list.',
  noTeam: 'I do not support a team',
  badgeNote: 'The crests belong to the clubs and appear here only so you can spot your team. This app is a demo and is not affiliated with them.',
  yes: 'Yes',
  no: 'No',
  ask: {
    manele: ['Do you listen to manele?', 'Who do you listen to?'],
    rock: ['Do you listen to rock or metal?', 'Which bands do you like?'],
    hiphop: ['Do you listen to hip-hop or trap?', 'Who do you listen to?'],
    electronic: ['Do you dance to electronic music?', 'Which DJs would you go to see?'],
    pop: ['Do you listen to pop?', 'Who do you listen to?'],
    jazz: ['Do you listen to jazz, soul or folk?', 'Who do you listen to?'],
    standup: ['Do you like stand-up?', 'Which comedians would you go to see?'],
    theatre: ['Do you go to the theatre?', 'Which actors would you go to see?'],
  },
  askLead: 'If you say no, we stop recommending it.',
  which: 'Which kinds?',
  pickNote: 'Tick as many as you like, or none.',
  moreForCoins: (left, coins) => `${left} more for +${coins}`,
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
