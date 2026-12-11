import { randomUUID } from 'node:crypto';
import { pool, ensureSchema } from '@/lib/db';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function makeInviteCode(len = 7): string {
  const bytes = randomUUID().replace(/-/g, '');
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[parseInt(bytes.slice(i * 2, i * 2 + 2), 16) % ALPHABET.length];
  }
  return out;
}

export async function createGroup(ownerId: string, name: string) {
  await ensureSchema();
  const id = randomUUID();
  const code = makeInviteCode();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'INSERT INTO groups (id, name, invite_code, owner_id) VALUES ($1, $2, $3, $4)',
      [id, name.trim(), code, ownerId],
    );
    await client.query('INSERT INTO memberships (group_id, user_id) VALUES ($1, $2)', [
      id,
      ownerId,
    ]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return { id, code };
}

export async function findGroupByCode(code: string) {
  await ensureSchema();
  const { rows } = await pool.query(
    'SELECT id, name, invite_code, owner_id, drawn_at FROM groups WHERE invite_code = $1',
    [code.toLowerCase()],
  );
  return rows[0] ?? null;
}

export async function listGroupsForUser(userId: string) {
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT g.name, g.invite_code, g.drawn_at,
            (SELECT count(*)::int FROM memberships m WHERE m.group_id = g.id) AS member_count
       FROM groups g
       JOIN memberships m ON m.group_id = g.id AND m.user_id = $1
      ORDER BY g.created_at DESC`,
    [userId],
  );
  return rows;
}

export type Member = {
  id: string;
  name: string;
  wishlist: string;
  isYou: boolean;
  isOwner: boolean;
};

export async function getGroupState(code: string, userId: string) {
  const group = await findGroupByCode(code);
  if (!group) return null;
  const { rows } = await pool.query(
    `SELECT m.user_id, u.name, m.wishlist
       FROM memberships m JOIN users u ON u.id = m.user_id
      WHERE m.group_id = $1 ORDER BY m.joined_at`,
    [group.id],
  );
  const isMember = rows.some((r) => r.user_id === userId);
  if (!isMember) return { group, isMember: false as const, members: [] as Member[] };

  let match: { name: string; wishlist: string } | null = null;
  if (group.drawn_at) {
    const { rows: m } = await pool.query(
      `SELECT u.name, mm.wishlist
         FROM draws d
         JOIN users u ON u.id = d.receiver_id
         JOIN memberships mm ON mm.group_id = d.group_id AND mm.user_id = d.receiver_id
        WHERE d.group_id = $1 AND d.giver_id = $2`,
      [group.id, userId],
    );
    if (m[0]) match = { name: m[0].name, wishlist: m[0].wishlist };
  }

  return {
    group,
    isMember: true as const,
    members: rows.map((r) => ({
      id: r.user_id,
      name: r.name,
      wishlist: r.wishlist,
      isYou: r.user_id === userId,
      isOwner: r.user_id === group.owner_id,
    })) satisfies Member[],
    match,
  };
}

/** Rotating shuffle: no self-assignment for n >= 2, still random. */
export async function runDraw(groupId: string) {
  await ensureSchema();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT user_id FROM memberships WHERE group_id = $1',
      [groupId],
    );
    if (rows.length < 2) throw new Error('Need at least 2 members');
    const ids = rows.map((r: { user_id: string }) => r.user_id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    await client.query('DELETE FROM draws WHERE group_id = $1', [groupId]);
    for (let i = 0; i < ids.length; i++) {
      await client.query(
        'INSERT INTO draws (group_id, giver_id, receiver_id) VALUES ($1, $2, $3)',
        [groupId, ids[i], ids[(i + 1) % ids.length]],
      );
    }
    await client.query('UPDATE groups SET drawn_at = now() WHERE id = $1', [groupId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
