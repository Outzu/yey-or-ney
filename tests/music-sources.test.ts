import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARTISTS } from '@/data/artists';
import { artistsFromYouTube } from '@/domain/taste';
import { finishOAuth, startOAuth } from '@/server/accounts/oauth';
import { env } from '@/server/env';
import { readSpotifyArtists } from '@/server/spotify';
import { readYouTubeArtists } from '@/server/youtube';

const reply = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
afterEach(() => vi.unstubAllGlobals());

describe('artistsFromYouTube', () => {
  it('găsește artiști în canale și în titlurile clipurilor muzicale', () => {
    const found = artistsFromYouTube(
      ['MetallicaVEVO', 'Rețete rapide'],
      [
        { title: 'Florin Salam & Necunoscut - Hit', channel: 'O casă de discuri', category: '10' },
        { title: 'Altceva', channel: 'Florin Salam - Topic', category: '10' },
        { title: 'Korn - cum se coace porumbul', channel: 'Grădina', category: '26' },
      ],
      ARTISTS,
    );
    expect(found).toEqual(['florin-salam', 'metallica']);
  });
});

describe('readYouTubeArtists', () => {
  it('citește toate paginile, cu tokenul doar în antet', async () => {
    const fetch = vi.fn(async (input: URL, init: RequestInit) => {
      expect(init.headers).toEqual({ Authorization: 'Bearer secret' });
      expect(input.href).not.toContain('secret');
      if (input.pathname.endsWith('/videos')) return reply({ items: [] });
      return input.searchParams.get('pageToken')
        ? reply({ items: [{ snippet: { title: 'Korn' } }] })
        : reply({ items: [{ snippet: { title: 'Metallica' } }], nextPageToken: 'p2' });
    });
    vi.stubGlobal('fetch', fetch);
    expect((await readYouTubeArtists('secret')).sort()).toEqual(['korn', 'metallica']);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('tratează un cont fără canal ca gol, dar semnalează lipsa permisiunii', async () => {
    vi.stubGlobal('fetch', async () => reply({}, 404));
    expect(await readYouTubeArtists('t')).toEqual([]);
    vi.stubGlobal('fetch', async () => reply({}, 403));
    await expect(readYouTubeArtists('t')).rejects.toThrow('403');
    vi.stubGlobal('fetch', async () => reply({ error: { errors: [{ reason: 'accessNotConfigured' }] } }, 403));
    await expect(readYouTubeArtists('t')).rejects.toMatchObject({ cause: 'accessNotConfigured' });
    vi.stubGlobal('fetch', async () => reply({ error: { errors: [{ reason: 'youtubeSignupRequired' }] } }, 401));
    expect(await readYouTubeArtists('t')).toEqual([]);
  });
});

describe('readSpotifyArtists', () => {
  it('adună cele trei topuri și păstrează doar artiștii din catalog', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      reply({ items: [{ name: url.includes('short_term') ? 'Korn' : 'Metallica' }, { name: 'Necunoscut' }] }),
    );
    expect(await readSpotifyArtists('t')).toEqual(['metallica', 'korn']);
  });
  it('semnalează lipsa permisiunii', async () => {
    vi.stubGlobal('fetch', async () => reply({}, 403));
    await expect(readSpotifyArtists('t')).rejects.toThrow('403');
  });
  it('cere topurile separat de autentificare', () => {
    env.spotify = { id: 'client', secret: 'secret' };
    expect(new URL(startOAuth('spotify').url).searchParams.get('scope')).toBe('');
    expect(new URL(startOAuth('spotify-music').url).searchParams.get('scope')).toBe('user-top-read');
  });
});

describe('OAuth Google', () => {
  it('cere profilul la autentificare și YouTube doar la conectare, pe același redirect', () => {
    env.google = { id: 'client', secret: 'secret' };
    const signIn = new URL(startOAuth('google').url).searchParams;
    const youtube = new URL(startOAuth('youtube-music').url).searchParams;
    expect(signIn.get('scope')).toBe('openid profile');
    expect(youtube.get('scope')).toBe('https://www.googleapis.com/auth/youtube.readonly');
    expect(youtube.get('redirect_uri')).toBe(signIn.get('redirect_uri'));
    expect(youtube.get('access_type')).toBeNull();
    expect(youtube.get('state')).not.toBe(signIn.get('state'));
    expect(signIn.get('code_challenge_method')).toBe('S256');
  });

  it('citește identitatea din id_token', async () => {
    env.google = { id: 'client', secret: 'secret' };
    const payload = Buffer.from(JSON.stringify({ sub: '42', given_name: 'Ana' })).toString('base64url');
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      expect(String(init.body)).toContain('code_verifier=verificator');
      return reply({ access_token: 'a', id_token: `x.${payload}.y` });
    });
    expect(await finishOAuth('google', 'cod', 'verificator')).toEqual({
      provider: 'google', externalId: '42', name: 'Ana', idToken: `x.${payload}.y`,
    });
  });
});
