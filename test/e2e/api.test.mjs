import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

/** Minimal cookie jar: fetch does not do it for us outside a browser. */
function makeClient() {
  let cookie = '';
  return async function call(path, { method = 'GET', body, jar = true } = {}) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(cookie && jar ? { cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    if (jar) {
      const set = res.headers.getSetCookie?.() ?? [];
      for (const c of set) {
        if (c.startsWith('santa_session=')) cookie = c.split(';')[0];
        if (c.startsWith('santa_session=;')) cookie = '';
      }
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* html responses */ }
    return { status: res.status, json, text, headers: res.headers };
  };
}

test('health endpoint reports the database', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, db: 'up' });
});

test('full Secret Santa flow over HTTP', async () => {
  const alice = makeClient();
  const bob = makeClient();
  const suffix = randomUUID().slice(0, 8);

  assert.equal((await alice('/api/groups')).status, 401, 'anonymous access is rejected');

  const signupA = await alice('/api/auth/signup', {
    method: 'POST',
    body: { email: `alice-${suffix}@example.com`, name: 'Alice Test', password: 'password123' },
  });
  assert.equal(signupA.status, 200);

  const created = await alice('/api/groups', { method: 'POST', body: { name: 'CI Group' } });
  assert.equal(created.status, 200);
  const code = created.json.code;
  assert.ok(code);

  const signupB = await bob('/api/auth/signup', {
    method: 'POST',
    body: { email: `bob-${suffix}@example.com`, name: 'Bob Test', password: 'password123' },
  });
  assert.equal(signupB.status, 200);
  assert.equal((await bob('/api/groups/join', { method: 'POST', body: { code } })).status, 200);

  await alice(`/api/groups/${code}/wish`, {
    method: 'PATCH',
    body: { wishlist: 'Bookshop vouchers' },
  });
  await bob(`/api/groups/${code}/wish`, { method: 'PATCH', body: { wishlist: 'Coffee beans' } });

  const beforeDraw = await alice(`/api/groups/${code}`);
  assert.equal(beforeDraw.json.members.length, 2);
  assert.equal(beforeDraw.json.match, null);

  assert.equal((await bob(`/api/groups/${code}/draw`, { method: 'POST' })).status, 403);
  assert.equal((await alice(`/api/groups/${code}/draw`, { method: 'POST' })).status, 200);
  assert.equal(
    (await alice(`/api/groups/${code}/draw`, { method: 'POST' })).status,
    409,
    'a second draw is refused',
  );

  const a = (await alice(`/api/groups/${code}`)).json.match;
  const b = (await bob(`/api/groups/${code}`)).json.match;
  assert.equal(a.name, 'Bob Test');
  assert.equal(b.name, 'Alice Test');
  assert.notEqual(a.name, 'Alice Test', 'nobody draws themselves');
});

test('authentication errors are explicit', async () => {
  const client = makeClient();
  const suffix = randomUUID().slice(0, 8);
  const email = `carol-${suffix}@example.com`;

  assert.equal(
    (await client('/api/auth/signup', {
      method: 'POST',
      body: { email, name: 'Carol', password: 'password123' },
    })).status,
    200,
  );
  assert.equal(
    (await client('/api/auth/signup', {
      method: 'POST',
      body: { email, name: 'Carol', password: 'password123' },
    })).status,
    409,
  );

  const fresh = makeClient();
  assert.equal(
    (await fresh('/api/auth/login', {
      method: 'POST',
      body: { email, password: 'wrong-password' },
    })).status,
    401,
  );
  assert.equal(
    (await fresh('/api/auth/login', { method: 'POST', body: { email, password: 'password123' } }))
      .status,
    200,
  );
  assert.equal((await fresh('/api/groups')).status, 200, 'session cookie works');
});

test('Google start redirects to the public origin, never the container origin', async () => {
  const res = await fetch(`${BASE}/api/auth/google/start`, { redirect: 'manual' });
  assert.equal(res.status, 307);
  const location = res.headers.get('location') ?? '';
  assert.ok(
    location.startsWith(BASE),
    `redirect should stay on ${BASE}, got ${location}`,
  );
  assert.ok(!location.includes('localhost:3000') || BASE.includes('localhost:3000'));
});

test('the web app manifest is served and installable', async () => {
  const res = await fetch(`${BASE}/manifest.webmanifest`);
  assert.equal(res.status, 200);
  const manifest = await res.json();

  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name && manifest.short_name);
  assert.ok(
    manifest.icons.some((i) => i.sizes === '192x192'),
    'Android install prompt needs a 192px icon',
  );
  assert.ok(
    manifest.icons.some((i) => i.purpose === 'maskable'),
    'Android adaptive icons need a maskable icon',
  );

  for (const icon of manifest.icons) {
    const iconRes = await fetch(`${BASE}${icon.src}`);
    assert.equal(iconRes.status, 200, `${icon.src} should exist`);
    assert.match(iconRes.headers.get('content-type') ?? '', /image\/png/);
  }

  const html = await (await fetch(`${BASE}/`)).text();
  assert.match(html, /rel="manifest"/, 'the page must link the manifest');
  assert.match(html, /apple-touch-icon/, 'iOS needs an apple-touch-icon');
});

test('a user who is not a member cannot read a group', async () => {
  const owner = makeClient();
  const stranger = makeClient();
  const suffix = randomUUID().slice(0, 8);

  await owner('/api/auth/signup', {
    method: 'POST',
    body: { email: `owner-${suffix}@example.com`, name: 'Owner', password: 'password123' },
  });
  const code = (await owner('/api/groups', { method: 'POST', body: { name: 'Private' } })).json
    .code;

  await stranger('/api/auth/signup', {
    method: 'POST',
    body: { email: `stranger-${suffix}@example.com`, name: 'Stranger', password: 'password123' },
  });
  const peek = await stranger(`/api/groups/${code}`);
  assert.equal(peek.status, 200);
  assert.equal(peek.json.isMember, false);
  assert.deepEqual(peek.json.members, []);
});
