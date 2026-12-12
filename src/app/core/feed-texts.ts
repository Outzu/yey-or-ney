import { computed, inject } from '@angular/core';
import { I18n } from './i18n';

// Separat de messages.*, ca textele feed-ului să se încarce doar odată cu paginile lui.
const plural = new Intl.PluralRules('ro');
const many = (count: number, one: string, other: string) =>
  count === 1 ? one : `${count} ${plural.select(count) === 'few' ? '' : 'de '}${other}`;

const ro = {
  feed: {
    title: 'Feed',
    lead: 'Recenzii de după, postări de dinainte și poze de la fani cu bilet.',
    filtered: (title: string) => `Postări despre ${title}`,
    all: 'Tot feed-ul',
    posts: (count: number) => many(count, 'o postare', 'postări'),
    reviews: (count: number) => many(count, 'o recenzie', 'recenzii'),
    average: (value: number) => `${value.toFixed(1).replace('.', ',')} din 5`,
    empty: 'Încă nu a scris nimeni aici.',
    signIn: 'Intră în cont ca să postezi recenzii, poze și comentarii.',
    noTicket: 'Poți posta și comenta doar la evenimentele pentru care ai bilet. Verificăm biletul pe server.',
    buy: 'Vezi evenimentele cu bilete',
    compose: 'Scrie o postare',
    event: 'Evenimentul',
    text: 'Ce vrei să spui?',
    placeholder: 'Cum a fost? La ce să fie atenți ceilalți?',
    stars: 'Stele',
    starsNote: 'Opțional. Stelele fac din postare o recenzie și se pot da după ce a început evenimentul.',
    noStars: 'Fără stele',
    star: (count: number) => (count === 1 ? 'o stea' : `${count} stele`),
    photo: 'Adaugă o poză',
    removePhoto: 'Scoate poza',
    publish: 'Publică',
    reviewPoints: (points: number) => `O recenzie cu stele îți aduce ${points} de puncte, o dată pe eveniment.`,
    demo: 'demo',
    verified: 'bilet verificat',
    reviewed: 'a dat o recenzie',
    posted: 'a postat',
    like: 'Apreciază',
    unlike: 'Nu mai aprecia',
    likes: (count: number) => many(count, 'o apreciere', 'aprecieri'),
    comments: (count: number) => many(count, 'un comentariu', 'comentarii'),
    comment: 'Scrie un comentariu',
    send: 'Trimite',
    commentSignIn: 'Intră în cont ca să comentezi.',
    commentNoTicket: 'Comentezi după ce ai bilet la acest eveniment.',
    delete: 'Șterge postarea',
    deleteConfirm: 'Ștergi postarea? Nu se poate anula.',
    photoAlt: (name: string) => `Poza postată de ${name}`,
    errors: {
      'no-ticket': 'Nu ai bilet la acest eveniment, deci nu poți posta sau comenta aici.',
      'not-started': 'Stelele se pot da doar după ce a început evenimentul. Publică fără stele sau revino după.',
      'no-event': 'Evenimentul nu există.',
    } as Record<string, string>,
    failed: 'Nu a mers. Încearcă din nou.',
  },
  notifications: {
    title: 'Notificări',
    empty: 'Nicio notificare încă. Apar aici aprecierile, comentariile și punctele primite.',
    like: (actor: string) => `${actor} ți-a apreciat postarea`,
    comment: (actor: string) => `${actor} ți-a comentat postarea`,
    points: (points: number, reason: string) => `Ai primit ${points} de puncte: ${reason}`,
    reasons: {
      photo: 'poză de profil', taste: 'artiștii preferați', city: 'orașul tău',
      public: 'profil public', review: 'o recenzie cu stele',
    } as Record<string, string>,
    all: 'Toate notificările',
    failed: 'Nu am putut încărca notificările. Încearcă din nou.',
    open: 'Vezi postarea',
    points_link: 'Vezi punctele',
  },
  rewards: {
    title: 'Puncte și reduceri',
    lead: 'Strângi puncte când îți completezi profilul și când scrii recenzii, apoi le schimbi pe coduri de reducere la bilete.',
    balance: 'Punctele tale',
    points: (count: number) => many(count, 'un punct', 'puncte'),
    earnTitle: 'Cum strângi puncte',
    steps: {
      photo: 'Pune o poză de profil', taste: 'Alege artiștii preferați', city: 'Spune-ne orașul',
      public: 'Fă-ți profilul public',
    } as Record<string, string>,
    review: 'Scrie o recenzie cu stele la un eveniment la care ai fost',
    perEvent: 'la fiecare eveniment',
    done: 'Făcut',
    goSettings: 'Mergi la setări',
    goFeed: 'Mergi la feed',
    redeemTitle: 'Schimbă punctele',
    reward: (percent: number) => `${percent}% reducere la bilete`,
    cost: (points: number) => `${points} de puncte`,
    redeem: 'Ia codul',
    notEnough: 'Nu ai încă destule puncte.',
    codesTitle: 'Codurile tale',
    codesNote: 'Fiecare cod e doar al tău și merge o singură dată, la orice eveniment cu bilete pe Yey or Ney. Îl scrii la comandă, în câmpul pentru cod promo.',
    noCodes: 'Nu ai luat încă niciun cod.',
    used: 'Folosit',
    unused: 'Nefolosit',
    copy: 'Copiază',
    copied: 'Codul a fost copiat.',
    created: (code: string) => `Gata! Codul tău este ${code}.`,
    failed: 'Nu a mers. Încearcă din nou.',
  },
};

type FeedTexts = typeof ro;

const en: FeedTexts = {
  feed: {
    title: 'Feed',
    lead: 'After-event reviews, before-event posts and photos from fans with tickets.',
    filtered: (title) => `Posts about ${title}`,
    all: 'The whole feed',
    posts: (count) => (count === 1 ? '1 post' : `${count} posts`),
    reviews: (count) => (count === 1 ? '1 review' : `${count} reviews`),
    average: (value) => `${value.toFixed(1)} out of 5`,
    empty: 'Nobody has written here yet.',
    signIn: 'Sign in to post reviews, photos and comments.',
    noTicket: 'You can post and comment only on events you have a ticket for. We check the ticket on the server.',
    buy: 'See events with tickets',
    compose: 'Write a post',
    event: 'Event',
    text: 'What do you want to say?',
    placeholder: 'How was it? What should others watch out for?',
    stars: 'Stars',
    starsNote: 'Optional. Stars turn the post into a review and can be given once the event has started.',
    noStars: 'No stars',
    star: (count) => (count === 1 ? '1 star' : `${count} stars`),
    photo: 'Add a photo',
    removePhoto: 'Remove photo',
    publish: 'Publish',
    reviewPoints: (points) => `A review with stars earns you ${points} points, once per event.`,
    demo: 'demo',
    verified: 'verified ticket',
    reviewed: 'reviewed',
    posted: 'posted',
    like: 'Like',
    unlike: 'Unlike',
    likes: (count) => (count === 1 ? '1 like' : `${count} likes`),
    comments: (count) => (count === 1 ? '1 comment' : `${count} comments`),
    comment: 'Write a comment',
    send: 'Send',
    commentSignIn: 'Sign in to comment.',
    commentNoTicket: 'You can comment once you have a ticket for this event.',
    delete: 'Delete post',
    deleteConfirm: 'Delete the post? This cannot be undone.',
    photoAlt: (name) => `Photo posted by ${name}`,
    errors: {
      'no-ticket': 'You have no ticket for this event, so you cannot post or comment here.',
      'not-started': 'Stars can be given only after the event has started. Publish without stars or come back later.',
      'no-event': 'The event does not exist.',
    },
    failed: 'That did not work. Try again.',
  },
  notifications: {
    title: 'Notifications',
    empty: 'No notifications yet. Likes, comments and points show up here.',
    like: (actor) => `${actor} liked your post`,
    comment: (actor) => `${actor} commented on your post`,
    points: (points, reason) => `You earned ${points} points: ${reason}`,
    reasons: {
      photo: 'profile photo', taste: 'favourite artists', city: 'your city', public: 'public profile',
      review: 'a review with stars',
    },
    all: 'All notifications',
    failed: 'Could not load notifications. Try again.',
    open: 'See the post',
    points_link: 'See your points',
  },
  rewards: {
    title: 'Points and discounts',
    lead: 'You collect points by completing your profile and writing reviews, then swap them for ticket discount codes.',
    balance: 'Your points',
    points: (count) => (count === 1 ? '1 point' : `${count} points`),
    earnTitle: 'How to earn points',
    steps: {
      photo: 'Add a profile photo', taste: 'Pick your favourite artists', city: 'Tell us your city',
      public: 'Make your profile public',
    },
    review: 'Write a review with stars for an event you went to',
    perEvent: 'for each event',
    done: 'Done',
    goSettings: 'Go to settings',
    goFeed: 'Go to the feed',
    redeemTitle: 'Swap your points',
    reward: (percent) => `${percent}% off tickets`,
    cost: (points) => `${points} points`,
    redeem: 'Get the code',
    notEnough: 'You do not have enough points yet.',
    codesTitle: 'Your codes',
    codesNote: 'Each code is yours alone and works once, for any event with tickets on Yey or Ney. Enter it at checkout, in the promo code field.',
    noCodes: 'You have not taken any code yet.',
    used: 'Used',
    unused: 'Unused',
    copy: 'Copy',
    copied: 'Code copied.',
    created: (code) => `Done! Your code is ${code}.`,
    failed: 'That did not work. Try again.',
  },
};

export function feedTexts() {
  const i18n = inject(I18n);
  return computed(() => (i18n.locale() === 'en' ? en : ro));
}

/** „acum 5 min”, „acum 3 h”, apoi data. */
export function ago(iso: string, locale: 'ro' | 'en', now = Date.now()): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  const tag = locale === 'en' ? 'en-GB' : 'ro-RO';
  const relative = new Intl.RelativeTimeFormat(tag, { numeric: 'auto', style: 'short' });
  if (minutes < 60) return relative.format(-Math.max(1, minutes), 'minute');
  if (minutes < 24 * 60) return relative.format(-Math.round(minutes / 60), 'hour');
  return new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Bucharest' })
    .format(new Date(iso));
}
