import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { findOrCreateGoogleUser, startSession } from '@/lib/auth';
import { GOOGLE_STATE_COOKIE, exchangeCode } from '@/lib/google';
import { publicOrigin } from '@/lib/url';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const origin = publicOrigin(req);
  const url = new URL(req.url);
  const jar = await cookies();
  const expected = jar.get(GOOGLE_STATE_COOKIE)?.value;
  const state = url.searchParams.get('state');

  try {
    if (!expected || !state || expected !== state) throw new Error('Invalid OAuth state');
    const code = url.searchParams.get('code');
    if (!code) throw new Error(url.searchParams.get('error') ?? 'Missing authorization code');

    const identity = await exchangeCode(origin, code);
    if (!identity.emailVerified) throw new Error('Google account email is not verified');

    const user = await findOrCreateGoogleUser(identity);
    await startSession(user.id);
    jar.delete(GOOGLE_STATE_COOKIE);

    return NextResponse.redirect(new URL('/', origin));
  } catch (err) {
    console.error('[google-callback]', err);
    jar.delete(GOOGLE_STATE_COOKIE);
    return NextResponse.redirect(new URL('/?error=google_signin_failed', origin));
  }
}
