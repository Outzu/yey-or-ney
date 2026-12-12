import { describe, expect, it } from 'vitest';
import { ARTISTS } from '@/data/artists';
import { ARTIST_PHOTOS } from '@/data/artist-photos';
import { existsSync } from 'node:fs';
import { countTakeoutPlays, genreShares, mergeTaste, tasteFromInterview, tasteFromPlays } from '@/domain/taste';

describe('tasteFromInterview', () => {
  const known = new Set(['a', 'b', 'c', 'd', 'e']);
  it('dă greutate maximă favoriților, cel mult trei', () => {
    const taste = tasteFromInterview(['a', 'b', 'c', 'd', 'e'], ['a', 'b', 'c', 'd'], known);
    expect(taste).toEqual({ a: 1, b: 1, c: 1, d: 0.45, e: 0.45 });
  });
  it('ignoră id-uri necunoscute, duplicate și favoriți nealeși', () => {
    expect(tasteFromInterview(['a', 'a', 'x'], ['b'], known)).toEqual({ a: 0.45 });
  });
  it('păstrează ponderile importate, dar coboară un fost favorit', () => {
    const taste = tasteFromInterview(['a', 'b', 'c'], ['c'], known, { a: 0.8, b: 1, d: 0.9 });
    expect(taste).toEqual({ a: 0.8, b: 0.45, c: 1 });
  });
});

describe('Google Takeout', () => {
  const play = (name: string, header = 'YouTube Music') => ({ header, subtitles: [{ name }] });
  it('numără doar YouTube Music și curăță „- Topic”', () => {
    const history = [play('Florin Salam - Topic'), play('Florin Salam'), play('Vlog', 'YouTube'), { header: 'YouTube Music' }];
    expect(countTakeoutPlays(history)).toEqual({ 'Florin Salam': 2 });
  });
  it('refuză alt fișier', () => expect(() => countTakeoutPlays({})).toThrow());
  it('potrivește numele fără diacritice și ignoră artiștii inventați', () => {
    const taste = tasteFromPlays({ 'nicolae guta': 10, 'Florin Salam Official': 5, 'Nelu de la Subsol': 99, Necunoscut: 50 }, ARTISTS);
    expect(taste).toEqual({ 'nicolae-guta': 1, 'florin-salam': 0.5 });
  });
  it('nu crapă fără potriviri', () => expect(tasteFromPlays({ X: 1 }, ARTISTS)).toEqual({}));
});

it('mergeTaste păstrează semnalul mai puternic', () => {
  expect(mergeTaste({ a: 0.45, b: 1 }, { a: 0.9, b: 0.2, c: 0.3 })).toEqual({ a: 0.9, b: 1, c: 0.3 });
});

it('genreShares ordonează genurile după cât sunt ascultate', () => {
  const catalog = new Map(ARTISTS.map((a) => [a.id, a]));
  expect(genreShares({ metallica: 1, korn: 1, 'florin-salam': 0.5 }, catalog)).toEqual([
    { genre: 'metal', share: 1 }, { genre: 'rock', share: 1 }, { genre: 'manele', share: 0.25 },
  ]);
  expect(genreShares({}, catalog)).toEqual([]);
});

it('fiecare poză există, aparține unui artist și are autor, licență și sursă', () => {
  for (const [id, credit] of Object.entries(ARTIST_PHOTOS)) {
    expect(ARTISTS.some((a) => a.id === id), id).toBe(true);
    expect(existsSync(`public/artists/${id}.webp`), id).toBe(true);
    expect(credit.author && credit.licence && credit.source, id).toBeTruthy();
  }
});
