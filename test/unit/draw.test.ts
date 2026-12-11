import test from 'node:test';
import assert from 'node:assert/strict';
import { assign, assertValidDraw } from '../../lib/draw';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `user-${i}`);

test('draw assigns exactly one gift per member', () => {
  for (const size of [2, 3, 4, 5, 8, 23]) {
    const members = ids(size);
    const pairs = assign(members);
    assert.equal(pairs.length, size);
    assert.equal(new Set(pairs.map((p) => p.giver)).size, size);
    assert.equal(new Set(pairs.map((p) => p.receiver)).size, size);
  }
});

test('nobody ever draws themselves (5 000 random draws)', () => {
  const members = ids(6);
  for (let i = 0; i < 5000; i++) {
    for (const pair of assign(members)) {
      assert.notEqual(pair.giver, pair.receiver);
    }
  }
});

test('odd and even group sizes both form a single cycle', () => {
  for (const size of [2, 3, 4, 7]) {
    const members = ids(size);
    const pairs = assign(members);
    // Walking from any giver must return to it after exactly `size` hops.
    const next = new Map(pairs.map((p) => [p.giver, p.receiver]));
    let cursor = members[0];
    let hops = 0;
    do {
      cursor = next.get(cursor)!;
      hops++;
    } while (cursor !== members[0] && hops <= size);
    assert.equal(hops, size);
  }
});

test('rejects impossible groups and duplicates', () => {
  assert.throws(() => assign([]), /at least 2/);
  assert.throws(() => assign(['a']), /at least 2/);
  assert.throws(() => assign(['a', 'a']), /Duplicate/);
});

test('assertValidDraw catches a self-draw', () => {
  assert.throws(
    () => assertValidDraw(['a', 'b'], [{ giver: 'a', receiver: 'a' }, { giver: 'b', receiver: 'b' }]),
    /drew themselves/,
  );
});

test('draws are not deterministic', () => {
  const members = ids(6);
  const shapes = new Set(
    Array.from({ length: 40 }, () =>
      assign(members).map((p) => `${p.giver}>${p.receiver}`).join(','),
    ),
  );
  assert.ok(shapes.size > 10, `expected varied draws, got ${shapes.size}`);
});
