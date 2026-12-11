import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { pool, ensureSchema } from '@/lib/db';
import { findGroupByCode } from '@/lib/groups';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const code = String(body.code ?? '').trim().toLowerCase();
  const group = await findGroupByCode(code);
  if (!group) return NextResponse.json({ error: 'No group with that invite code.' }, { status: 404 });

  await ensureSchema();
  await pool.query(
    'INSERT INTO memberships (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [group.id, user.id],
  );
  return NextResponse.json({ ok: true, code: group.invite_code });
}
