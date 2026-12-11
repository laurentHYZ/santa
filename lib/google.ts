import { createRemoteJWKSet, jwtVerify } from 'jose';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export const GOOGLE_STATE_COOKIE = 'santa_oauth_state';

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(origin: string): string {
  return `${process.env.APP_URL?.replace(/\/$/, '') || origin}/api/auth/google/callback`;
}

export function authorizationUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export type GoogleIdentity = { sub: string; email: string; name: string; emailVerified: boolean };

/** Exchanges the authorization code and verifies the returned ID token against Google's JWKS. */
export async function exchangeCode(origin: string, code: string): Promise<GoogleIdentity> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(origin),
      grant_type: 'authorization_code',
    }),
  });

  if (!res.ok) {
    throw new Error(`Google token exchange failed (${res.status})`);
  }

  const tokens = (await res.json()) as { id_token?: string };
  if (!tokens.id_token) throw new Error('Google returned no ID token');

  const { payload } = await jwtVerify(tokens.id_token, JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: process.env.GOOGLE_CLIENT_ID!,
  });

  const email = typeof payload.email === 'string' ? payload.email : '';
  if (!email) throw new Error('Google account has no email');

  return {
    sub: String(payload.sub),
    email: email.toLowerCase(),
    name: (typeof payload.name === 'string' && payload.name.trim()) || email.split('@')[0],
    emailVerified: payload.email_verified === true,
  };
}
