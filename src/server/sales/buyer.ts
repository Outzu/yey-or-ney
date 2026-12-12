import { randomBytes } from 'node:crypto';
import type { UserRecord } from '../accounts/types';
import { COOKIES, readCookie } from '../preferences';
import type { Sales } from './service';

export const GUEST_MS = 30 * 24 * 60 * 60 * 1000;

export const newGuest = () => randomBytes(24).toString('base64url');

/** Cumpărătorul fără cont: un cod aleator păstrat într-un cookie httpOnly, imposibil de ghicit. */
export function guestOf(cookieHeader: string): string | undefined {
  const guest = readCookie(cookieHeader, COOKIES.guest);
  return guest && /^[\w-]{32}$/.test(guest) ? `guest-${guest}` : undefined;
}

/**
 * Cine cumpără: contul, dacă există, altfel vizitatorul.
 * Comenzile făcute înainte de autentificare trec în cont când omul revine la ele.
 */
export async function buyerOf(
  sales: Sales,
  user: UserRecord | undefined,
  cookieHeader: string,
  orderId?: string,
): Promise<string | undefined> {
  const guest = guestOf(cookieHeader);
  if (user && guest) await sales.adopt(guest, user.id, orderId);
  return user?.id ?? guest;
}
