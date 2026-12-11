import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getGroupState } from '@/lib/groups';
import { GroupView } from '@/app/components/GroupView';
import { SignOut } from '@/app/components/SignOut';

export const dynamic = 'force-dynamic';

export default async function GroupPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await getSessionUser();
  if (!user) redirect('/');

  const state = await getGroupState(code.toLowerCase(), user.id);
  if (!state) {
    return (
      <main className="wrap">
        <h1>Group not found</h1>
        <p className="lead">That invite code does not match any group.</p>
        <Link href="/">← Back home</Link>
      </main>
    );
  }

  if (!state.isMember) {
    return (
      <main className="wrap">
        <header className="top">
          <Link className="brand" href="/" style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className="dot">✦</span> Secret Santa
          </Link>
          <SignOut />
        </header>
        <h1>{state.group.name}</h1>
        <p className="lead">You are not a member of this group yet.</p>
        <Link href="/">Join it from your dashboard →</Link>
      </main>
    );
  }

  const initial = {
    group: {
      name: state.group.name,
      invite_code: state.group.invite_code,
      owner_id: state.group.owner_id,
      drawn_at: state.group.drawn_at ? new Date(state.group.drawn_at).toISOString() : null,
    },
    isMember: true,
    members: state.members,
    match: state.match ?? null,
  };

  return (
    <main className="wrap">
      <header className="top">
        <Link className="brand" href="/" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className="dot">✦</span> Secret Santa
        </Link>
        <SignOut />
      </header>
      <GroupView initial={initial} />
      <footer>
        <Link href="/">← All groups</Link>
      </footer>
    </main>
  );
}
