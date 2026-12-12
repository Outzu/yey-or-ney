export interface PhotoCredit {
  author: string;
  licence: string;
  licenceUrl?: string;
  /** Pagina fișierului din Wikimedia Commons. */
  source: string;
}

/**
 * Pozele din public/artists, toate libere, din Wikimedia Commons. Sunt decupate la 240 × 240.
 * Licențele cer menționarea autorului, deci o poză nouă intră doar împreună cu datele de aici.
 */
export const ARTIST_PHOTOS: Readonly<Record<string, PhotoCredit>> = {
  'florin-salam': {
    author: 'Whiskyice, cropped by Ionutzmovie',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Florin_Salam.png',
  },
  'nicolae-guta': {
    author: 'yayamusicproduction',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Nicolae_Guta.png',
  },
  'adrian-minune': {
    author: 'Doa Music, cropped by Ionutzmovie',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Adrian_Minune.jpg',
  },
  'grasu-xxl': {
    author: 'Dan1el21',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Grasu_XXL_la_Suceava.jpg',
  },
  'travis-scott': {
    author: 'PhilipRomano',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:TravisScott-byPhilipRomano_(cropped).jpg',
  },
  'playboi-carti': {
    author: 'Wojciech Pędzich',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Playboi_Carti,_Clout_Festival_2024_05_(cropped).jpg',
  },
  'lil-uzi-vert': {
    author: 'Icebox',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Lil_Uzi_Vert_(2018).png',
  },
  'yeat': {
    author: '16.Osc',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Yeat.png',
  },
  'swae-lee': {
    author: 'Icebox',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Swae_Lee_(2019).png',
  },
  'trippie-redd': {
    author: 'Ralph Arvesen',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Trippie_Redd_2018_better_crop.png',
  },
  'ken-carson': {
    author: 'Guywelch2000',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Ken_Carson_playing_Gears_of_War_E-Day_at_Emergence_LA,_2026.jpg',
  },
  'joey-valence-brae': {
    author: 'Drew de F Fawkes',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Joey_Valence_%26_Brae,_House_of_Vans,_London.jpg',
  },
  'beastie-boys': {
    author: 'Maddy Julien',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Beastie_Boys_2009_(6184423405).jpg',
  },
  'pitbull': {
    author: 'Zach Catanzareti Photo',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Pitbull_(52703405994)_(cropped).jpg',
  },
  'inna': {
    author: 'Global Records',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Inna_at_Masked_Singer_Romania_2021.jpg',
  },
  'dj-snake': {
    author: 'Arno Partissimo',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:DJS-Presskit05_(cropped).jpg',
  },
  'timmy-trumpet': {
    author: 'Lennert Kools',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Timmy-Trumpet-WIkipedia.jpg',
  },
  'alan-walker': {
    author: 'AMERICAN PATRIOT NEWS',
    licence: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Alan_Walker_visits_Spangdahlem.jpg',
  },
  'martin-garrix': {
    author: 'SandraMicova',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Martin_Garrix_(December_2026).png',
  },
  'boris-brejcha': {
    author: 'Gauvain',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Boris_brejcha_2017_03_12.jpg',
  },
  'holy-priest': {
    author: 'MRNTZTELLO',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:HOLY_PRIEST_at_RAVE_REBELS.jpg',
  },
  'yousuke-yukimatsu': {
    author: 'Kalai Ramu',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Yousuke_Yukimatsu,_2026_(cropped).jpg',
  },
  'padre-guilherme': {
    author: 'Nuță Lucian from Cluj-Napoca, Romania',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:DJ_Padre_Guilherme_(54632198212).jpg',
  },
  'charlotte-de-witte': {
    author: 'Alan Overbeek',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Charlotte_de_witte-1513626416.jpg',
  },
  'amelie-lens': {
    author: 'Rayukk',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Amelie_Lens_06_2022.jpg',
  },
  'noisia': {
    author: 'Sergey Kozak',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Nik_Roos_from_Noisia.jpg',
  },
  'pendulum': {
    author: 'wonker from London, United Kingdom',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Pendulum_Live_Electric_2007.jpg',
  },
  'limp-bizkit': {
    author: 'ECarterSterling',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Limp_Bizkit_(cropped).jpg',
  },
  'linkin-park': {
    author: 'James Minchin III (rights holder), CeriRoberts (Warner Records representative)',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Linkin_Park_-_From_Zero_Lead_Press_Photo_-_James_Minchin_III.jpg',
  },
  'korn': {
    author: 'Sven Mandel',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Korn_-_2022156202911_2022-06-05_Rock_am_Ring_-_Sven_-_1D_X_MK_II_-_2645_-_B70I4504.jpg',
  },
  'five-seconds-of-summer': {
    author: 'Alex Goykhman',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:5sos-NZ4A4323.jpg',
  },
  'sombr': {
    author: 'SWinxy',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Guests_at_the_2026_Met_Gala_184_(cropped1).jpg',
  },
  'arctic-monkeys': {
    author: 'Bill Ebbesen',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Arctic_Monkeys_-_Orange_Stage_-_Roskilde_Festival_2014.jpg',
  },
  'fontaines-dc': {
    author: 'Paul Hudson from United Kingdom',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Fontaines_D.C._(49135254267).jpg',
  },
  'idles': {
    author: 'Alexander Kellner',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Idles_am_Haldern_Pop_Festival_2019_-_25_-_Foto_Alexander_Kellner.jpg',
  },
  'vita-de-vie': {
    author: 'Razvan Socol',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Vi%C8%9Ba_de_Vie_unplugged_(aug_2012).JPG',
  },
  'alternosfera': {
    author: 'Cebanu Ghenadie',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:MarcelBostan.jpg',
  },
  'robin-and-the-backstabbers': {
    author: 'Ralucul',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Robin_and_the_Backstabbers.JPG',
  },
  'slash-myles-kennedy': {
    author: 'Kreepin Deth',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Slash_live_in_London_2022_(Cropped_-_upright).jpg',
  },
  'guns-n-roses': {
    author: 'AxeAdam20',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:GNR_Belgrade_2025_05_(cropped).jpg',
  },
  'metallica': {
    author: 'Library of Congress Life',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Metallica_March_2024.jpg',
  },
  'jinjer': {
    author: 'Frank Schwichtenberg',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Jinjer_-_Wacken_Open_Air_2023_12.jpg',
  },
  'venom': {
    author: 'Jonas Rogowski',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Venom_at_Party.San_Metal_Open_Air_2013.jpg',
  },
  'overkill': {
    author: 'Wojciech Pędzich',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Overkill,_Summer_Dying_Loud_2024_24.jpg',
  },
  'mgla': {
    author: 'S. Bollmann',
    licence: 'Attribution',
    source: 'https://commons.wikimedia.org/wiki/File:Mgla_Dark_Troll_2019_10.jpg',
  },
  'therion': {
    author: 'Andreas Lawen, Fotandi',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Therion_-_Wacken_Open_Air_2016-AL3449.jpg',
  },
  'six-feet-under': {
    author: 'Martin Rulsch, Wikimedia Commons',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Six_Feet_Under_at_Hatefest_(Martin_Rulsch)_26.jpg',
  },
  'lake-of-tears': {
    author: 'Serguei Trouchelle',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:AX_Lake_of_Tears_ProRock-01.jpg',
  },
  'triptykon': {
    author: 'Andreas Lawen, Fotandi',
    licence: 'CC BY-SA 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Triptykon_-_Wacken_Open_Air_2016-AL3480_(cropped).jpg',
  },
  'kamasi-washington': {
    author: 'Krists Luhaers',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:POS17_@Kristsll-397_(36005903335)_(cropped).jpg',
  },
  'marcus-miller': {
    author: 'Quejaytee',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Marcus_Miller,_2026_(cropped).jpg',
  },
  'robert-glasper': {
    author: 'SSPoffice',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:RG_Trio_3.jpg',
  },
  'erykah-badu': {
    author: 'Danielle G. Campbell',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Erykah_Badu_at_EssenceFest_2025_-_01_(cropped).jpg',
  },
};
