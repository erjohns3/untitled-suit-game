import test from 'node:test';
import assert from 'node:assert/strict';
import { Dance, PARTS } from '../public/dance.js';
import { MOVES, FLOOR, HIDE, BLOCKS } from '../public/dance-world.js';
const seeded = a => () => { a = (a * 16807 + 11) % 2147483647; return a / 2147483647; }, DT = 1 / 30;
// A crew that reacts after `lag` seconds, and forgets a part now and then.
function party(seed, lag, slip = 0, limit = 200) {
  const g = new Dance(seeded(seed)), rng = seeded(seed + 7); g.start(); let seen = null, at = 0, skip = {};
  while (g.phase === 'play' && g.s.time < limit) {
    const s = g.s, m = s.move, to = s.rage ? [s.rage.spot.x, s.rage.spot.z] : m?.tile;
    if (m && m.from !== seen) { seen = m.from; at = s.time + lag; skip = Object.fromEntries(PARTS.map(p => [p, rng() < slip])); }
    const go = (x, z) => g.input('legs', { x: Math.max(-1, Math.min(1, x * 3)), z: Math.max(-1, Math.min(1, z * 3)) });
    if (s.rage) go(s.z > -2.9 && Math.abs(s.x) < 4.9 ? Math.sign(to[0]) * 9 : to[0] - s.x, s.z > -2.9 && Math.abs(s.x) < 4.9 ? 0 : to[1] - s.z);
    else if (m && s.time > at) {
      if (!skip.legs) go(to[0] - s.x, to[1] - s.z); else go(0, 0);
      for (const side of ['left', 'right']) if (!skip[side]) g.input(side, { x: m[side][0], y: m[side][1] });
      if (!skip.head) g.input('head', { lean: m.lean });
    }
    if (g.q && g.q.t < 6) g.input('head', { answer: g.q.right });
    g.step(DT);
  }
  return g;
}
test('a quick crew nails the whole party', () => { for (let i = 1; i < 6; i++) { const g = party(i * 77, .35); assert.equal(g.phase, 'won'); assert.ok(g.s.perfect >= 22, `${g.s.perfect} perfect`); } });
test('a slow, forgetful crew usually survives but gets into trouble; an idle one never does', t => {
  const runs = Array.from({ length: 30 }, (_, i) => party(i * 31 + 5, .7, .13)), won = runs.filter(g => g.phase === 'won').length;
  console.log(`clumsy dancers won ${won}/30, perfect ${(runs.reduce((a, g) => a + g.s.perfect, 0) / 30).toFixed(1)} of 24, ${(runs.reduce((a, g) => a + g.s.time, 0) / 30).toFixed(0)}s`);
  assert.ok(won >= 15);
  for (let i = 0; i < 5; i++) { const g = new Dance(seeded(i + 50)); g.start(); while (g.phase === 'play' && g.s.time < 200) g.step(DT); assert.equal(g.phase, 'caught'); }
});
test('each part is judged by its own controls, and every move is possible', () => {
  for (const [, l, r, lean] of MOVES) assert.ok(Math.hypot(...l) > .9 && Math.hypot(...r) > .9 && Math.abs(lean) <= 1);
  const g = new Dance(seeded(2)); g.start(); g.step(DT); const m = g.s.move; assert.ok(Math.abs(m.tile[0]) <= FLOOR.x && Math.abs(m.tile[1]) <= FLOOR.z);
  Object.assign(m, { left: [0, 1], right: [0, 1], lean: 1 });
  for (let i = 0; i < 20; i++) { g.input('left', { x: 0, y: 1 }); g.step(DT); } assert.deepEqual([g.s.move.on.left, g.s.move.on.right, g.s.move.on.head], [true, false, false]);
  for (let i = 0; i < 20; i++) { g.input('head', { lean: 1 }); g.step(DT); } assert.ok(g.s.move.on.head);
});
test('hiding spots are reachable, junk input is ignored', () => {
  for (const h of HIDE) assert.ok(!BLOCKS.some(b => Math.abs(h.x - b.x) < b.w / 2 + .35 && Math.abs(h.z - b.z) < b.d / 2 + .35));
  const g = new Dance(seeded(3)); g.start(); g.input('legs', { x: 1e9, z: NaN }); g.input('left', 'x'); g.input('head', null); for (let i = 0; i < 90; i++) g.step(DT); assert.ok(g.s.x <= 6.16 && Number.isFinite(g.s.z));
});
