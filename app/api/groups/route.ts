import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createGroup, listGroupsForUser } from '@/lib/groups';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  return NextResponse.json({ groups: await listGroupsForUser(user.id) });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? '').trim();
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ error: 'Group name must be 2–60 characters.' }, { status: 400 });
  }
  const group = await createGroup(user.id, name);
  return NextResponse.json({ ok: true, code: group.code });
}
