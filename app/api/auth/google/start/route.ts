import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { GOOGLE_STATE_COOKIE, authorizationUrl, googleConfigured } from '@/lib/google';
import { publicOrigin } from '@/lib/url';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const origin = publicOrigin(req);

  if (!googleConfigured()) {
    return NextResponse.redirect(new URL('/?error=google_not_configured', origin));
  }

  const state = randomBytes(24).toString('hex');
  const jar = await cookies();
  jar.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });

  return NextResponse.redirect(authorizationUrl(origin, state));
}
