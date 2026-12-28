import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../public/sim.js';
import { W, BODY, bodyPt, handPt, roofH } from '../public/world.js';

const seeded = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DT = 1 / 30;

// A crew of four "players" who react `lag` ticks late, like people do.
function crew(seed, lag = 12, foresight = 0, limit = 300) {
  const g = new Game(seeded(seed)); g.start();
  const past = []; let wait = 0;
  while (g.phase === 'play' && g.s.time < limit) {
    const s = g.s;
    past.push([s.th, s.om]); const [th, om] = past[Math.max(0, past.length - 1 - lag)];
    const e = th + om * foresight;
    g.input('head', { lean: Math.abs(e) > 0.1 ? -Math.sign(e) : 0 });
    if (g.q && g.q.t < 6) g.input('head', { answer: g.q.right });
    const loose = s.slots.find(o => o.s === 1), empty = s.slots.find(o => o.s === 0);
    const onRoof = s.mode === 'roof';
    const goal = loose ? loose.x : s.holding ? empty.x : W.pile.x + 20;
    let walk = 0, climb = 0;
    const to = (x, tol) => { walk = Math.abs(s.x - x) > tol ? Math.sign(x - s.x) : 0; return !walk; };
    if (loose || s.holding) {
      if (onRoof) to(goal, 12); else if (s.mode === 'ladder' || to(W.ladderX, 15)) climb = 1;
    } else if (onRoof) { if (to(W.eave.x + 20, 12)) climb = -1; } else if (s.mode === 'ladder') climb = -1; else to(goal, 12);
    g.input('legs', { walk, climb });
    const sh = bodyPt(s, BODY.shoulder);
    const point = (side, x, h) => {
      g.input(side, { aim: { x: x - sh.x, h: h - sh.h } });
      const p = handPt(s, side); return Math.hypot(p.x - x, p.h - h) < 32;
    };
    wait -= DT;
    let hit = false, side = 'left';
    if (loose) { side = 'right'; hit = point('right', loose.x, roofH(loose.x)); }
    else if (s.holding) hit = onRoof && point('left', empty.x, roofH(empty.x));
    else hit = !onRoof && point('left', W.pile.x, W.pile.h);
    if (hit && wait <= 0) { g.input(side, { act: true }); wait = 0.5; }
    g.step(DT);
  }
  return g;
}

test('a clumsy crew usually finishes, but does fall over', () => {
  const runs = Array.from({ length: 40 }, (_, i) => crew(i + 1));
  const won = runs.filter(g => g.phase === 'won');
  const avg = f => (runs.reduce((a, g) => a + f(g), 0) / runs.length).toFixed(1);
  console.log(`won ${won.length}/40, avg time ${avg(g => g.s.time)}s, falls ${avg(g => g.s.falls)}, final suspicion ${avg(g => g.s.sus)}`);
  assert.ok(won.length >= 24);
  assert.ok(runs.some(g => g.s.falls > 0));
});
test('walking with nobody balancing ends in a fall', () => {
  const g = new Game(seeded(3)); g.start(); g.input('legs', { walk: 1 });
  for (let i = 0; i < 300 && !g.s.falls; i++) g.step(DT);
  assert.equal(g.s.falls, 1);
});
test('standing still is safe', () => {
  const g = new Game(seeded(4)); g.start();
  for (let i = 0; i < 300; i++) g.step(DT);
  assert.equal(g.s.falls, 0);
});
test('a bad answer raises suspicion; full suspicion ends the game', () => {
  const g = new Game(seeded(5)); g.start();
  g.q = { text: '', opts: ['', '', ''], right: 0, t: 5 };
  g.input('head', { answer: 1 }); assert.equal(g.s.sus, 30);
  g.s.sus = 100; g.s.watcher.watching = true; g.s.th = 0.5; g.step(DT); assert.ok(g.s.rage); assert.equal(g.phase, 'play');
  for (let i = 0; i < 30 * 12 && g.phase === 'play'; i++) g.step(DT); assert.equal(g.phase, 'caught');
});
test('junk input is ignored', () => {
  const g = new Game(seeded(6)); g.start();
  g.input('left', { aim: { x: 'zzz', h: null } }); g.input('legs', { walk: 1e99 }); g.input('head', { answer: 'x' }); g.input('legs', null);
  g.step(DT); assert.ok(Number.isFinite(g.s.x) && Number.isFinite(g.s.hands.left.x));
});
test('mistakes stack while he is wary, then the bar fades back to nothing', () => {
  const g = new Game(seeded(7)); g.start(); g.askT = 1e9;
  g.suspect(20); const one = g.s.sus; g.suspect(20); assert.ok(g.s.sus > one * 2, 'a second mistake straight after hurts more');
  g.suspect(20); assert.ok(g.s.sus > 65 && g.s.sus < 100); const top = g.s.sus;
  for (let i = 0; i < 80; i++) g.step(DT); assert.equal(g.s.sus, top);
  for (let i = 0; i < 30 * 45; i++) g.step(DT); assert.equal(g.s.sus, 0);
});
test('on the roof he climbs up after you, and the chimney hides you', () => {
  const up = () => { const g = new Game(seeded(8)); g.start(); Object.assign(g.s, { mode: 'roof', x: 1000, h: roofH(1000) }); g.suspect(200); g.step(DT); assert.ok(g.s.rage); return g; };
  const slow = up(); for (let i = 0; i < 30 * 30 && slow.phase === 'play'; i++) slow.step(DT); assert.equal(slow.phase, 'caught'); assert.ok(slow.s.watcher.h > 200);
  const quick = up(); for (let i = 0; i < 60 && quick.s.rage; i++) { quick.input('legs', { walk: 1 }); quick.input('head', { lean: -Math.sign(quick.s.th + quick.s.om * .5) }); quick.step(DT); }
  assert.equal(quick.s.rage, null); assert.equal(quick.phase, 'play'); assert.ok(quick.s.sus <= 35);
});
