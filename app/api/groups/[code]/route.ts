import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getGroupState } from '@/lib/groups';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const { code } = await params;
  const state = await getGroupState(code.toLowerCase(), user.id);
  if (!state) return NextResponse.json({ error: 'Group not found.' }, { status: 404 });
  return NextResponse.json(state);
}
