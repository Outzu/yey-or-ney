import type { PhotoCredit } from './artist-photos';

const unsplash = (author: string, page: string): PhotoCredit => ({
  author,
  licence: 'Unsplash License',
  licenceUrl: 'https://unsplash.com/license',
  source: `https://unsplash.com/photos/${page}`,
});

/**
 * Pozele fanilor demo și ale influencerilor inventați, din public/fans, decupate la 240 × 240.
 * Oamenii din poze nu au legătură cu profilurile; pagina de credite o spune.
 */
export const FAN_PHOTOS: Readonly<Record<string, PhotoCredit>> = {
  ilinca: unsplash('Zulfugar Karimov', 'young-woman-with-windblown-hair-smiles-against-a-city-skyline-brVPC2Zp1tw'),
  denis: unsplash('Nicolas Horn', 'man-in-red-crew-neck-shirt-ARBQCe2GrjQ'),
  radu: unsplash('Josias Garibay', 'a-smiling-young-man-in-a-dark-blue-sweater-rifCUO-4X8k'),
  tudor: unsplash('Akshar Dave', 'man-in-black-crew-neck-shirt-wearing-black-framed-eyeglasses-gFCAkq8_V2Y'),
  mara: unsplash('Rita Malçok', 'woman-in-red-shirt-smiling-oOhTXx5mJqI'),
  daria: unsplash('Kristijan Arsov', 'woman-in-pink-coat-smiling-WMOkeD-UbHo'),
  vlad: unsplash('Mostafa KordZangeneh', 'man-in-black-crew-neck-t-shirt-_tcJW4nqVtw'),
  // Persoană reală: portretul de pe site-ul HACKSTAGE, folosit pentru demo-ul de la hackathonul pe care îl organizează.
  selly: {
    author: 'HACKSTAGE',
    licence: 'Folosită pentru demo-ul de la HACKSTAGE',
    licenceUrl: 'https://hackstage.ai/rules',
    source: 'https://hackstage.ai/assets/jury/andrei-selaru.jpg',
  },
  matei: unsplash('Gabriel Arancibia', 'man-in-brown-coat-standing-near-concrete-wall-smiles-wYvCXc-xUTg'),
};
