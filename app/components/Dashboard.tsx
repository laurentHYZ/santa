'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type GroupRow = { name: string; invite_code: string; drawn_at: string | null; member_count: number };

export function Dashboard({ groups }: { groups: GroupRow[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong.');
      return data;
    } finally {
      setBusy(false);
    }
  }

  async function createGroup(e: React.FormEvent) {
    e.preventDefault();
    try {
      const data = await post('/api/groups', { name });
      setName('');
      router.push(`/g/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the group.');
    }
  }

  async function joinGroup(e: React.FormEvent) {
    e.preventDefault();
    try {
      const data = await post('/api/groups/join', { code });
      setCode('');
      router.push(`/g/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join the group.');
    }
  }

  return (
    <>
      {error && <div className="err" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <h2>Your groups</h2>
        {groups.length === 0 ? (
          <p className="muted">No groups yet — create one, or join with an invite code.</p>
        ) : (
          <ul className="list">
            {groups.map((g) => (
              <li key={g.invite_code}>
                <Link href={`/g/${g.invite_code}`}>{g.name}</Link>
                <span className="badge">
                  {g.member_count} {g.member_count === 1 ? 'member' : 'members'} · {g.drawn_at ? 'drawn' : 'open'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>Create a group</h2>
        <form onSubmit={createGroup} className="row">
          <div className="grow">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Family, Secret Santa 2026…"
              aria-label="Group name"
            />
          </div>
          <button type="submit" disabled={busy || name.trim().length < 2}>Create</button>
        </form>
      </div>

      <div className="card">
        <h2>Join a group</h2>
        <form onSubmit={joinGroup} className="row">
          <div className="grow">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Invite code, e.g. k4m2p9x"
              aria-label="Invite code"
            />
          </div>
          <button type="submit" className="ghost" disabled={busy || code.trim().length < 4}>Join</button>
        </form>
      </div>
    </>
  );
}
