import test from 'node:test';
import assert from 'node:assert/strict';
import { Office } from '../public/office.js';
import { ROOM, STATIONS, LANES, HIDE, free, hand } from '../public/office-world.js';
import { robot } from './robot.js';

const seeded = a => () => { a = (a * 16807 + 11) % 2147483647; return a / 2147483647; };
const DT = 1 / 30;
const drive = (g, think) => { const o = think(g.s, g.q, DT); for (const r of ['legs', 'head', 'left', 'right']) g.input(r, o[r]); if (g.q && 'answer' in o) g.input('head', { answer: o.answer }); g.step(DT); };
function shift(seed, limit = 400) { const g = new Office(seeded(seed)), think = robot(); g.start(); while (g.phase === 'play' && g.s.time < limit) drive(g, think); return g; }
test('four players using only their own controls can finish the office', () => {
  const runs = [1, 2, 3, 4, 5, 6, 7, 8].map(n => shift(n * 991));
  console.log(runs.map(g => `${g.phase} ${g.s.time.toFixed(0)}s drops ${g.s.falls} sus ${g.s.sus.toFixed(0)}`).join(' | '));
  assert.ok(runs.every(g => g.phase === 'won'));
});
test('one hand alone cannot pick anything up, and letting go drops it', () => {
  const g = new Office(seeded(3)); g.start(); const s = g.s;
  Object.assign(s, { x: -7.66, z: 1, yaw: -Math.PI / 2 }); s.hands.left.y = s.hands.right.y = .87;
  for (let i = 0; i < 40; i++) { g.input('left', { swing: 1 }); g.step(DT); } assert.equal(s.held, null);
  s.hands.left.a = -.75;
  for (let i = 0; i < 40 && !s.held; i++) { g.input('left', { swing: 1 }); g.input('right', { swing: -1 }); g.step(DT); } assert.equal(s.held, 'paper');
  Object.assign(s, { x: -5, z: -1 }); g.step(DT);
  for (let i = 0; i < 90; i++) { g.input('left', { swing: -1 }); g.input('right', { swing: 0 }); g.step(DT); }
  assert.equal(s.held, null); assert.equal(s.falls, 1); assert.equal(s.items[0].at, 'rest');
});
test('nobody can walk through walls or tables, and junk input is ignored', () => {
  const g = new Office(seeded(4)); g.start(); g.input('legs', { go: 1e9, strafe: NaN }); g.input('head', 'x'); g.input('left', { swing: '9' });
  for (let i = 0; i < 300; i++) { g.input('legs', { go: 1, strafe: i % 90 < 20 ? 1 : 0 }); g.input('head', { yaw: i % 70 < 25 ? 1 : 0 }); g.step(DT); assert.ok(Math.abs(g.s.x) <= ROOM.x - .34 && Math.abs(g.s.z) <= ROOM.z - .34); }
  assert.ok(Number.isFinite(hand(g.s, 'left').x));
});
test('legs step sideways without turning, and only the head turns the body', () => {
  const g = new Office(seeded(5)); g.start(); const x = g.s.x, z = g.s.z;
  for (let i = 0; i < 15; i++) { g.input('legs', { strafe: 1 }); g.step(DT); }
  assert.ok(g.s.x > x + .3); assert.ok(Math.abs(g.s.z - z) < .01); assert.equal(g.s.yaw, 0);
  for (let i = 0; i < 15; i++) { g.input('legs', { strafe: 0 }); g.input('head', { yaw: 1 }); g.step(DT); }
  assert.ok(g.s.yaw > .5);
});
test('a full bar starts a chase: run and you are safe, freeze and you are caught', () => {
  let safe = 0, total = 0;
  for (const [x, z] of [[0, 4.6], [1.6, 1.28], [-6.4, 5.1], [6.8, -5.3], [-1.5, -5.6], [6, 2.1], [-7.6, 1]]) for (const i of [0, 2, 5, 7, 9]) {
    const [hx, hz] = LANES.at[i]; if (Math.hypot(x - hx, z - hz) < 1.5) continue;
    const make = () => { const g = new Office(seeded(9)); g.start(); Object.assign(g.s, { x, z }); Object.assign(g.s.watcher, { x: hx, z: hz }); g.suspect(200); g.step(DT); assert.ok(g.s.rage); return g; };
    const still = make(); for (let i = 0; i < 900 && still.phase === 'play'; i++) still.step(DT); assert.equal(still.phase, 'caught');
    const run = make(), think = robot(); for (let i = 0; i < 20; i++) run.step(DT); // most of a second to react
    for (let i = 0; i < 900 && run.phase === 'play' && run.s.rage; i++) drive(run, think);
    safe += run.phase === 'play' ? 1 : 0; total++;
  }
  console.log(`escaped ${safe} of ${total} chases`); assert.ok(safe > total * .6 );
});
test('Thaddeus keeps to clear walkways, and every job can be reached', () => {
  for (const [a, b] of LANES.links) for (let k = 0; k <= 1; k += .02) { const [x1, z1] = LANES.at[a], [x2, z2] = LANES.at[b]; assert.ok(free(x1 + (x2 - x1) * k, z1 + (z2 - z1) * k, .25), `lane ${a}-${b}`); }
  for (const t of [...STATIONS, ...HIDE]) assert.ok(free(t.x, t.z, .34), t.id ?? 'hide');
});
const at = id => { const g = new Office(seeded(6)), t = STATIONS.find(t => t.id === id); g.start(); g.askT = 1e9; Object.assign(g.s, { x: t.x, z: t.z, yaw: t.face }); g.step(DT); assert.equal(g.s.at, id); return [g, g.s.tasks.find(t => t.id === id)]; };
test('typing: the right hand for the key counts, the wrong hand is a suspicious typo', () => {
  const [g, t] = at('type'), hands = g.s.hands; hands.left.a = -.3; hands.right.a = .3;
  const tap = side => { hands[side].y = 1.05; g.step(DT); hands[side].y = .8; g.step(DT); };
  tap(t.side); tap(t.side); assert.equal(t.n, 2); assert.equal(g.s.sus, 0);
  tap(t.side === 'left' ? 'right' : 'left'); assert.equal(t.n, 1); assert.ok(g.s.sus > 0);
});
test('copier: buttons only work while the other arm holds the lid, and dropping it slams', () => {
  const [g, t] = at('copy'), hands = g.s.hands, press = () => { const m = g.s.marks[1]; Object.assign(hands.right, { a: m.a, y: m.y }); for (let i = 0; i < 8; i++) g.step(DT); };
  Object.assign(hands.right, { a: .48, y: .95 }); for (let i = 0; i < 20; i++) g.step(DT); assert.equal(t.n, 0);
  hands.left.y = 1.4; g.step(DT); press(); assert.equal(t.n, 1); hands.left.y = 1; g.step(DT); assert.equal(t.n, 0); assert.ok(g.s.sus > 0);
});
test('whiteboard: one hand on its dot is not enough', () => {
  const [g, t] = at('chart'), follow = sides => { for (let i = 0; i < 30; i++) { for (const m of g.s.marks) if (sides.includes(m.side)) Object.assign(g.s.hands[m.side], { a: m.a, y: m.y }); else g.s.hands[m.side].y = .6; g.step(DT); } };
  follow(['left']); assert.equal(t.n, 0); follow(['left', 'right']); assert.ok(t.n > .8);
});
