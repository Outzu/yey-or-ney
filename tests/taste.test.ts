import { describe, expect, it } from 'vitest';
import { ARTISTS } from '@/data/artists';
import { ARTIST_PHOTOS } from '@/data/artist-photos';
import { existsSync } from 'node:fs';
import { countTakeoutPlays, genreShares, learnTaste, LEARNED_CAP, mergeTaste, tasteFromInterview, tasteFromPlays } from '@/domain/taste';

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

describe('învățarea din interacțiuni', () => {
  const known = (id: string) => id !== 'necunoscut';
  it('aprecierea, comentariul și postarea ridică puțin artiștii evenimentului', () => {
    const liked = learnTaste({}, ['ian', 'azteca', 'necunoscut'], { kind: 'like' }, known);
    expect(liked).toEqual({ ian: 0.04, azteca: 0.04 });
    expect(learnTaste(liked, ['ian'], { kind: 'comment' }, known)).toEqual({ ian: 0.1, azteca: 0.04 });
    expect(learnTaste({}, ['ian'], { kind: 'post' }, known)).toEqual({ ian: 0.06 });
  });
  it('scoaterea aprecierii întoarce pasul, iar ponderea zero dispare', () => {
    const liked = learnTaste({}, ['ian'], { kind: 'like' }, known);
    expect(learnTaste(liked, ['ian'], { kind: 'unlike' }, known)).toEqual({});
  });
  it('recenzia bună ridică, cea proastă coboară, trei stele nu schimbă nimic', () => {
    const taste = { ian: 0.3 };
    expect(learnTaste(taste, ['ian'], { kind: 'review', stars: 5 }, known)).toEqual({ ian: 0.45 });
    expect(learnTaste(taste, ['ian'], { kind: 'review', stars: 1 }, known)).toEqual({ ian: 0.15 });
    expect(learnTaste(taste, ['ian'], { kind: 'review', stars: 3 }, known)).toBe(taste);
  });
  it('comportamentul nu trece de plafon și nu atinge favoriții aleși explicit', () => {
    let taste: Record<string, number> = { ian: 1, azteca: 0.55 };
    for (let n = 0; n < 50; n += 1) taste = { ...learnTaste(taste, ['ian', 'azteca', 'inna'], { kind: 'review', stars: 5 }, known) };
    expect(taste).toEqual({ ian: 1, azteca: LEARNED_CAP, inna: LEARNED_CAP });
    expect(learnTaste({ ian: 1 }, ['ian'], { kind: 'review', stars: 1 }, known)).toEqual({ ian: 1 });
    expect(learnTaste({ azteca: 0.9 }, ['azteca'], { kind: 'like' }, known)).toEqual({ azteca: 0.9 });
  });
  it('fără eveniment cunoscut nu se schimbă nimic', () => {
    const taste = { ian: 0.5 };
    expect(learnTaste(taste, [], { kind: 'like' }, known)).toBe(taste);
    expect(learnTaste(taste, ['necunoscut'], { kind: 'like' }, known)).toBe(taste);
  });
});
