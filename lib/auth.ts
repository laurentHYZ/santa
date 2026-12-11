import { randomBytes, randomUUID, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { pool, ensureSchema } from './db';

const scrypt = promisify(_scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const COOKIE = 'santa_session';
const SESSION_DAYS = 30;

export type User = { id: string; email: string; name: string };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = await scrypt(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

export async function createUser(email: string, name: string, password: string): Promise<User> {
  await ensureSchema();
  const id = randomUUID();
  const hash = await hashPassword(password);
  await pool.query(
    'INSERT INTO users (id, email, name, password_hash) VALUES ($1, $2, $3, $4)',
    [id, email.toLowerCase().trim(), name.trim(), hash],
  );
  return { id, email: email.toLowerCase().trim(), name: name.trim() };
}

export async function findUserByEmail(email: string) {
  await ensureSchema();
  const { rows } = await pool.query(
    'SELECT id, email, name, password_hash FROM users WHERE email = $1',
    [email.toLowerCase().trim()],
  );
  return rows[0] ?? null;
}

/**
 * Google sign-in: matches on the stable `sub` first, then links to an existing
 * email/password account with the same verified address, then creates a user.
 */
export async function findOrCreateGoogleUser(identity: {
  sub: string;
  email: string;
  name: string;
}): Promise<User> {
  await ensureSchema();
  const email = identity.email.toLowerCase().trim();

  const bySub = await pool.query('SELECT id, email, name FROM users WHERE google_sub = $1', [
    identity.sub,
  ]);
  if (bySub.rows[0]) return bySub.rows[0];

  const byEmail = await pool.query('SELECT id, email, name FROM users WHERE email = $1', [email]);
  if (byEmail.rows[0]) {
    await pool.query('UPDATE users SET google_sub = $2 WHERE id = $1', [
      byEmail.rows[0].id,
      identity.sub,
    ]);
    return byEmail.rows[0];
  }

  const id = randomUUID();
  const inserted = await pool.query(
    `INSERT INTO users (id, email, name, google_sub) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET google_sub = EXCLUDED.google_sub
     RETURNING id, email, name`,
    [id, email, identity.name.trim() || email.split('@')[0], identity.sub],
  );
  return inserted.rows[0];
}

export async function startSession(userId: string): Promise<void> {
  await ensureSchema();
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await pool.query(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)',
    [token, userId, expires],
  );
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await ensureSchema();
    await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
  }
  jar.delete(COOKIE);
}

export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  await ensureSchema();
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.name
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = $1 AND s.expires_at > now()`,
    [token],
  );
  return rows[0] ?? null;
}
