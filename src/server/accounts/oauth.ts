import { createHash, randomBytes } from 'node:crypto';
import { env } from '../env';
import type { Provider } from './types';

const CONFIG = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'openid profile',
  },
  // Permisiune separată, cerută doar la apăsarea butonului. Fără access_type=offline nu primim
  // refresh token, deci accesul expiră singur într-o oră.
  youtube: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    scope: 'https://www.googleapis.com/auth/youtube.readonly',
  },
  // Fără scope-uri: din Spotify folosim doar identitatea, nu și ascultările.
  spotify: {
    authorize: 'https://accounts.spotify.com/authorize',
    token: 'https://accounts.spotify.com/api/token',
    scope: '',
  },
} as const;

export type OAuthService = Provider | 'youtube';

/** YouTube folosește clientul și adresa de întoarcere ale lui Google. */
export const providerOf = (service: OAuthService): Provider =>
  service === 'youtube' ? 'google' : service;

export interface PendingOAuth {
  service: OAuthService;
  state: string;
  verifier: string;
  /** Codul grupului din invitație, ca după autentificare să ajungă înapoi la ea. */
  invite?: string;
}

export const callbackUrl = (provider: Provider) =>
  new URL(`/api/auth/${provider}/callback`, env.publicUrl).href;

export function startOAuth(service: OAuthService): { url: string; pending: PendingOAuth } {
  const provider = providerOf(service);
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const url = new URL(CONFIG[service].authorize);
  url.search = new URLSearchParams({
    client_id: env[provider]!.id,
    response_type: 'code',
    redirect_uri: callbackUrl(provider),
    scope: CONFIG[service].scope,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return { url: url.href, pending: { service, state, verifier } };
}

async function exchangeCode(service: OAuthService, code: string, verifier: string) {
  const provider = providerOf(service);
  const { id, secret } = env[provider]!;
  const response = await fetch(CONFIG[service].token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: callbackUrl(provider),
      client_id: id,
      client_secret: secret,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error(`${service}: schimbul codului a eșuat (${response.status})`);
  return (await response.json()) as { access_token: string; id_token?: string };
}

export const finishYouTube = async (code: string, verifier: string) =>
  (await exchangeCode('youtube', code, verifier)).access_token;

export async function finishOAuth(provider: Provider, code: string, verifier: string) {
  const tokens = await exchangeCode(provider, code, verifier);

  if (provider === 'google') {
    // Vine direct de la Google prin TLS, iar Firebase îi verifică din nou semnătura.
    const payload = JSON.parse(
      Buffer.from(tokens.id_token!.split('.')[1]!, 'base64url').toString(),
    ) as { sub: string; given_name?: string; name?: string };
    return {
      provider,
      externalId: payload.sub,
      name: payload.given_name ?? payload.name ?? '',
      idToken: tokens.id_token,
    };
  }
  const me = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!me.ok) throw new Error(`spotify: profilul nu a putut fi citit (${me.status})`);
  const profile = (await me.json()) as { id: string; display_name?: string | null };
  return { provider, externalId: profile.id, name: profile.display_name ?? '' };
}
