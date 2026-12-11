import { getSessionUser } from '@/lib/auth';
import { listGroupsForUser } from '@/lib/groups';
import { AuthPanel } from './components/AuthPanel';
import { Dashboard } from './components/Dashboard';
import { SignOut } from './components/SignOut';

export const dynamic = 'force-dynamic';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  let user = null;
  let groups: { name: string; invite_code: string; drawn_at: string | null; member_count: number }[] = [];

  try {
    user = await getSessionUser();
    if (user) {
      const rows = await listGroupsForUser(user.id);
      groups = rows.map((g) => ({
        name: g.name,
        invite_code: g.invite_code,
        drawn_at: g.drawn_at ? new Date(g.drawn_at).toISOString() : null,
        member_count: g.member_count,
      }));
    }
  } catch {
    // DB unreachable — render the landing page rather than a 500.
  }

  return (
    <main className="wrap">
      <header className="top">
        <div className="brand">
          <span className="dot">✦</span> Secret Santa
        </div>
        {user && <SignOut />}
      </header>

      {user ? (
        <>
          <h1>Hi {user.name.split(' ')[0]}.</h1>
          <p className="lead">
            Create a group, share the invite code, add your wish list. When everyone is in,
            the organiser runs the draw — nobody gets themselves.
          </p>
          <Dashboard groups={groups} />
        </>
      ) : (
        <>
          <h1>Draw names without the group chat chaos.</h1>
          <p className="lead">
            A small Secret Santa app: groups, invite links, wish lists, and a draw where
            nobody gets themselves and nobody is picked twice.
          </p>
          <AuthPanel googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)} initialError={error} />
        </>
      )}

      <footer>
        Prototype — Next.js standalone + Postgres on Coolify, no Vercel services.
      </footer>
    </main>
  );
}
