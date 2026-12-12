import { tasteFromPlays } from '@/domain/taste';
import { getArtists } from './catalog';

/** Ultima lună, ultimele șase luni și ultimul an. */
const RANGES = ['short_term', 'medium_term', 'long_term'];

/**
 * Artiștii din catalog aflați în topurile utilizatorului. La fel ca la YouTube,
 * nimic nu se salvează: doar bifăm artiști în chestionar, iar omul confirmă.
 */
export async function readSpotifyArtists(accessToken: string): Promise<string[]> {
  const tops = await Promise.all(
    RANGES.map(async (range) => {
      const response = await fetch(
        `https://api.spotify.com/v1/me/top/artists?limit=50&time_range=${range}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) throw new Error(`spotify: topul a răspuns ${response.status}`);
      return ((await response.json()) as { items?: { name: string }[] }).items ?? [];
    }),
  );
  // Locul 1 primește 50 de puncte, locul 50 unul singur.
  const points = new Map<string, number>();
  for (const top of tops) {
    top.forEach(({ name }, place) => points.set(name, (points.get(name) ?? 0) + 50 - place));
  }
  const taste = tasteFromPlays(Object.fromEntries(points), (await getArtists()).values());
  return Object.keys(taste).sort((a, b) => taste[b]! - taste[a]!);
}
