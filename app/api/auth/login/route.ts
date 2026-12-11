import { NextResponse } from 'next/server';
import { findUserByEmail, startSession, verifyPassword } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? '').trim();
  const password = String(body.password ?? '');

  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 });
  }
  await startSession(user.id);
  return NextResponse.json({ ok: true, user: { name: user.name, email: user.email } });
}
