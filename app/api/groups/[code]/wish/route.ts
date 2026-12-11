import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { pool, ensureSchema } from '@/lib/db';
import { findGroupByCode } from '@/lib/groups';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const { code } = await params;
  const group = await findGroupByCode(code.toLowerCase());
  if (!group) return NextResponse.json({ error: 'Group not found.' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const wishlist = String(body.wishlist ?? '').slice(0, 2000);

  await ensureSchema();
  const { rowCount } = await pool.query(
    'UPDATE memberships SET wishlist = $3 WHERE group_id = $1 AND user_id = $2',
    [group.id, user.id, wishlist],
  );
  if (!rowCount) return NextResponse.json({ error: 'You are not in this group.' }, { status: 403 });
  return NextResponse.json({ ok: true });
}
