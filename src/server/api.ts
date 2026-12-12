import { getEventDetails, getForYou } from './events';
import { readPreferences, toSession } from './preferences';

export type ApiResult = { status: 200; body: object } | { status: 404 };

/**
 * Rutele GET din /api. Le apelează atât Express (pentru browser), cât și
 * randarea de pe server, direct, fără un drum în plus prin rețea.
 */
export async function handleGet(pathname: string, cookieHeader: string): Promise<ApiResult> {
  const preferences = readPreferences(cookieHeader);
  if (pathname === '/api/session') return { status: 200, body: toSession(preferences) };
  if (pathname === '/api/for-you') {
    return { status: 200, body: await getForYou(preferences.fan.taste) };
  }
  const slug = /^\/api\/events\/([a-z0-9-]+)$/.exec(pathname)?.[1];
  const event = slug && (await getEventDetails(slug, preferences.fan.taste));
  return event ? { status: 200, body: event } : { status: 404 };
}
