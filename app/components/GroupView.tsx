'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Member = { id: string; name: string; wishlist: string; isYou: boolean; isOwner: boolean };
type State = {
  group: { name: string; invite_code: string; owner_id: string; drawn_at: string | null };
  isMember: boolean;
  members: Member[];
  match?: { name: string; wishlist: string } | null;
};

export function GroupView({ initial }: { initial: State }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [wish, setWish] = useState(initial.members.find((m) => m.isYou)?.wishlist ?? '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const drawn = Boolean(state.group.drawn_at);
  const isOwner = state.members.find((m) => m.isYou)?.isOwner ?? false;

  async function saveWish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const res = await fetch(`/api/groups/${state.group.invite_code}/wish`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wishlist: wish }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Could not save.');
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function runDraw() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/groups/${state.group.invite_code}/draw`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Draw failed.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Draw failed.');
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    const url = `${window.location.origin}/g/${state.group.invite_code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copy failed — select the code manually.');
    }
  }

  return (
    <>
      <h1>{state.group.name}</h1>
      <p className="lead">
        {drawn ? 'The draw is done. Only you can see your match.' : 'Share the invite code, then run the draw when everyone has joined.'}
      </p>

      {error && <div className="err" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        <h2>Invite</h2>
        <div className="row">
          <span className="code">{state.group.invite_code}</span>
          <button className="ghost" onClick={copyInvite} type="button">
            {copied ? 'Copied ✓' : 'Copy invite link'}
          </button>
        </div>
      </div>

      {drawn && state.match && (
        <div className="reveal">
          <div className="muted">You are the Secret Santa for</div>
          <div className="name">{state.match.name}</div>
          {state.match.wishlist ? (
            <p className="muted" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{state.match.wishlist}</p>
          ) : (
            <p className="muted" style={{ margin: 0 }}>No wish list yet.</p>
          )}
        </div>
      )}

      <div className="card">
        <h2>{state.members.length} in the group</h2>
        <ul className="list">
          {state.members.map((m) => (
            <li key={m.id}>
              <span>
                {m.name}
                {m.isYou && <span className="badge you" style={{ marginLeft: 8 }}>you</span>}
                {m.isOwner && <span className="badge" style={{ marginLeft: 6 }}>organiser</span>}
              </span>
              <span className="muted">{m.wishlist ? 'wish list ✓' : 'no wish list'}</span>
            </li>
          ))}
        </ul>

        {!drawn && isOwner && (
          <div style={{ marginTop: 16 }}>
            <button className="gold" onClick={runDraw} disabled={busy || state.members.length < 2}>
              {busy ? 'Drawing…' : 'Run the draw'}
            </button>
            {state.members.length < 2 && (
              <p className="muted" style={{ marginBottom: 0 }}>Need at least 2 members.</p>
            )}
          </div>
        )}
      </div>

      {!drawn && (
        <div className="card">
          <h2>Your wish list</h2>
          <form onSubmit={saveWish}>
            <div className="field">
              <label htmlFor="wish">Anything your Secret Santa should know?</label>
              <textarea
                id="wish"
                value={wish}
                onChange={(e) => setWish(e.target.value)}
                placeholder="Bookshop vouchers, size M socks, anything but another mug…"
              />
            </div>
            {saved && <div className="ok" style={{ marginBottom: 12 }}>Saved.</div>}
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save wish list'}</button>
          </form>
        </div>
      )}
    </>
  );
}
