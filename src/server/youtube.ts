import { artistsFromYouTube, type LikedVideo } from '@/domain/taste';
import { getArtists } from './catalog';

const API = 'https://www.googleapis.com/youtube/v3/';
/** 50 de rezultate pe pagină, o unitate din cota zilnică pentru fiecare pagină. */
const SUBSCRIPTION_PAGES = 20;
const LIKED_PAGES = 10;

interface Page {
  items?: { snippet?: { title?: string; channelTitle?: string; categoryId?: string } }[];
  nextPageToken?: string;
}

async function readAll(path: string, pages: number, accessToken: string) {
  const items: NonNullable<Page['items']> = [];
  let pageToken = '';
  for (let page = 0; page < pages; page++) {
    const url = new URL(path, API);
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('maxResults', '50');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    // Contul Google există, dar nu are canal YouTube: nu e nimic de citit.
    if (response.status === 404) break;
    if (!response.ok) {
      // Motivul deosebește un API oprit în proiect de o permisiune refuzată; ambele sunt 403.
      const failure = (await response.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[] } };
      const reason = failure.error?.errors?.[0]?.reason;
      if (reason === 'youtubeSignupRequired') break;
      throw new Error(`youtube: ${url.pathname} a răspuns ${response.status} (${reason ?? 'fără motiv'})`, { cause: reason });
    }
    const body = (await response.json()) as Page;
    items.push(...(body.items ?? []));
    pageToken = body.nextPageToken ?? '';
    if (!pageToken) break;
  }
  return items;
}

/**
 * Artiștii din catalog găsiți în abonamente și aprecieri. Datele YouTube nu se
 * salvează: rezultatul doar bifează artiști în chestionar, iar omul confirmă.
 */
export async function readYouTubeArtists(accessToken: string): Promise<string[]> {
  const [subscriptions, liked] = await Promise.all([
    readAll('subscriptions?mine=true', SUBSCRIPTION_PAGES, accessToken),
    readAll('videos?myRating=like', LIKED_PAGES, accessToken),
  ]);
  return artistsFromYouTube(
    subscriptions.map((item) => item.snippet?.title ?? ''),
    liked.map(({ snippet }): LikedVideo => ({
      title: snippet?.title ?? '',
      channel: snippet?.channelTitle ?? '',
      category: snippet?.categoryId ?? '',
    })),
    (await getArtists()).values(),
  );
}
