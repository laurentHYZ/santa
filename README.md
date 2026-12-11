# Santa

Secret Santa app: groups, invite codes, wish lists, and a draw where nobody gets themselves.

Next.js 15 (App Router, standalone) + Postgres. No Vercel services: it runs as one long-lived
Node process behind Coolify/Traefik.

## Features

- Email + password sign-up and sign-in (scrypt hashes, DB-backed sessions)
- Google sign-in (optional, hidden until configured)
- Groups with shareable invite codes, wish lists, one-shot draw by the organiser
- Draw guarantees: one gift in, one gift out, no self-assignment, single cycle

## Environment

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `postgresql://user:pass@<db-host>:5432/db` |
| `APP_URL` | recommended | Public origin, used to build the OAuth callback |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | optional | Enables the Google button |
| `PG_POOL_MAX` | optional | Connection pool size, default 10 |

The schema is created at boot (`lib/db.ts`), idempotently and behind an advisory lock — no
migration step at build time, since the database is not reachable from the build container.

## Google sign-in setup

1. Google Cloud Console → APIs & Services → Credentials → *Create credentials* → OAuth client ID
   → Web application.
2. Authorised redirect URI (must match exactly):
   `https://santa.apps.blueocean.monster/api/auth/google/callback`
3. Authorised JavaScript origin: `https://santa.apps.blueocean.monster`
4. Put the client ID and secret in the Coolify app's environment, then redeploy.

Until those two variables exist the Google button is not rendered, and `/api/auth/google/start`
bounces back to `/?error=google_not_configured`.

Accounts are linked by email: signing in with Google using the address of an existing
password account attaches Google to that same user.

## Tests

```bash
npm run typecheck      # tsc --noEmit
npm run test:unit      # draw invariants, 5k randomised draws
npm run build
npm start &            # needs DATABASE_URL
npm run test:e2e       # full HTTP flow against BASE_URL (default localhost:3000)
```

`.github/workflows/ci.yml` runs all of it on every pull request and on `main`, with a
`postgres:17-alpine` service container. Make the `CI / typecheck, unit, build, e2e` check
required on `main` so nothing merges without it.

## Deploy

Coolify → project Blue Ocean → app `santa`, build pack Nixpacks, `npm start`, port 3000,
health check `/api/health`, domain `santa.apps.blueocean.monster` (wildcard DNS already exists).
