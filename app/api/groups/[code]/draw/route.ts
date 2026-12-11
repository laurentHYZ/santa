import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findGroupByCode, runDraw } from '@/lib/groups';

export const dynamic = 'force-dynamic';

export async function POST(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const { code } = await params;
  const group = await findGroupByCode(code.toLowerCase());
  if (!group) return NextResponse.json({ error: 'Group not found.' }, { status: 404 });
  if (group.owner_id !== user.id) {
    return NextResponse.json({ error: 'Only the organiser can run the draw.' }, { status: 403 });
  }
  if (group.drawn_at) {
    return NextResponse.json({ error: 'The draw has already been run.' }, { status: 409 });
  }

  try {
    await runDraw(group.id);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Draw failed.' },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}
