/**
 * Pure draw logic. Kept dependency-free so it can be unit tested.
 *
 * Secret Santa draw: every member gives exactly one gift and receives exactly one,
 * and nobody draws themselves. Shuffling then rotating by one guarantees a single
 * cycle (no fixed points, no closed sub-groups) while staying uniformly random.
 */
export function assign(members: string[]): Array<{ giver: string; receiver: string }> {
  if (new Set(members).size !== members.length) {
    throw new Error('Duplicate members in draw');
  }
  if (members.length < 2) {
    throw new Error('Need at least 2 members');
  }

  const order = [...members];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  return order.map((giver, i) => ({ giver, receiver: order[(i + 1) % order.length] }));
}

/** Throws if a draw would break a Secret Santa rule. Used by tests and by runDraw. */
export function assertValidDraw(
  members: string[],
  pairs: Array<{ giver: string; receiver: string }>,
): void {
  if (pairs.length !== members.length) throw new Error('Pair count does not match member count');
  const givers = new Set(pairs.map((p) => p.giver));
  const receivers = new Set(pairs.map((p) => p.receiver));
  if (givers.size !== members.length) throw new Error('A member gives more than once');
  if (receivers.size !== members.length) throw new Error('A member receives more than once');
  for (const p of pairs) {
    if (!givers.has(p.receiver)) throw new Error('Receiver is not a member');
    if (p.giver === p.receiver) throw new Error('A member drew themselves');
  }
}
