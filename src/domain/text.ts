/** Pentru comparații: fără diacritice și fără majuscule. */
export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
