import { Pool } from 'pg';

const globalForPool = globalThis as unknown as { __santaPool?: Pool };

export const pool =
  globalForPool.__santaPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

globalForPool.__santaPool = pool;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            text PRIMARY KEY,
  email         text UNIQUE NOT NULL,
  name          text NOT NULL,
  password_hash text,
  google_sub    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Google accounts have no password; email/password accounts have no google_sub.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub text;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx
  ON users(google_sub) WHERE google_sub IS NOT NULL;


CREATE TABLE IF NOT EXISTS sessions (
  token      text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS groups (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  invite_code text UNIQUE NOT NULL,
  owner_id    text NOT NULL REFERENCES users(id),
  drawn_at    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  group_id  text NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wishlist  text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS draws (
  group_id    text NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  giver_id    text NOT NULL,
  receiver_id text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, giver_id)
);
`;

let schemaReady: Promise<void> | null = null;

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize concurrent container starts on the same schema.
    await client.query('SELECT pg_advisory_xact_lock(918273645)');
    await client.query(SCHEMA);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Idempotent, run-once-per-process schema bootstrap (replaces `prisma migrate deploy`). */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = migrate().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
