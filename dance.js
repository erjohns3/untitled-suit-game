// Rules for the disco level. Same shape as Game in sim.js, so the server treats them alike.
import { Game, TUNE } from './sim.js';
import { tempo } from './public/music.js';
import { ROOM, FLOOR, BLOCKS, HIDE, BODY_R, MOVES, ROUNDS, PER_ROUND } from './public/dance-world.js';

export const DANCE = {
  walk: 2.7, panic: 1.3,
  aim: 40 * Math.PI / 180,    // how far off an arm may point
  onTile: .62, early: .75, late: .3, // metres from the tile; beats either side of the hit that still count
  missed: [-7, 9, 19, 30, 42], // suspicion for 0, 1, 2, 3 or 4 parts wrong
  lookingAway: .6,            // he only half notices when he is not watching
  rageSpeed: 1.8, rageSpeedUp: .15, rageTop: 3,
};
const QUESTIONS = [
  ['Great party, right?', 'Best one this year.', 'Is there cake?', 'It is past my bedtime.'],
  ['Where did you learn to dance?', 'Night classes.', 'PE.', 'All four of us?'],
  ['Can I get you a drink?', 'Sparkling water, thanks.', 'Four juice boxes.', 'With a bendy straw!'],
  ['You are very flexible!', 'Yoga.', 'We swapped places.', 'My knees are a person.'],
  ['Do you know this song?', 'It’s a classic.', 'Is it from the cartoon?', 'Mum hates this one.'],
  ['Did you come here alone?', 'Just me tonight.', 'Define alone.', 'No! I mean yes!'],
];
export const PARTS = ['left', 'right', 'head', 'legs'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Dance extends Game {
  get level() { return 'dance'; }

  reset() {
    super.reset();
    this.s = {
      x: 0, z: 0, vx: 0, vz: 0, lean: 0, hands: { left: { x: -.3, y: -.95 }, right: { x: .3, y: -.95 } },
      beat: 0, bpm: tempo(0), move: null, last: null, done: 0, need: ROUNDS.length * PER_ROUND, perfect: 0,
      watcher: { x: -4.9, z: 1.5, y: 0, yaw: 0, watching: false }, rage: null, sus: 0, time: 0, falls: 0,
    };
    this.inp = { legs: { x: 0, z: 0 }, head: { lean: 0 }, left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
    this.ok = {}; this.bag = []; this.goal = [-4.9, -3]; this.askT = 16; this.lookT = 4;
  }
  release(role) { for (const k in this.inp[role]) this.inp[role][k] = 0; }
  input(role, m) {
    if (this.phase !== 'play' || !m || typeof m !== 'object') return;
    if (role === 'head' && 'answer' in m) return this.answer(m.answer);
    for (const k in this.inp[role]) if (Number.isFinite(m[k])) this.inp[role][k] = clamp(m[k], -1, 1);
  }

  step(dt) {
    if (this.phase !== 'play') return;
    const s = this.s, i = this.inp, D = DANCE; s.time += dt;
    s.bpm = tempo(s.sus); s.beat += dt * s.bpm / 60;
    const k = D.walk * (s.rage ? D.panic : 1) / Math.max(1, Math.hypot(i.legs.x, i.legs.z)), dx = i.legs.x * k - s.vx, dz = i.legs.z * k - s.vz, go = Math.min(1, 14 * dt / (Math.hypot(dx, dz) || 1));
    s.vx += dx * go; s.vz += dz * go; s.x += s.vx * dt; s.z += s.vz * dt; this.collide();
    s.lean += (i.head.lean - s.lean) * Math.min(1, 10 * dt);
    for (const side of ['left', 'right']) { // the arm points wherever the stick points, and hangs when it is let go
      const h = s.hands[side], a = i[side], d = Math.hypot(a.x, a.y), t = d < .35 ? { x: side === 'left' ? -.3 : .3, y: -.95 } : { x: a.x / d, y: a.y / d }, q = Math.min(1, 14 * dt);
      h.x += (t.x - h.x) * q; h.y += (t.y - h.y) * q;
    }
    if (!s.rage) { this.dance(); this.stroll(dt); if (this.phase === 'play') this.chat(dt, s.watcher.watching, QUESTIONS); } else s.move = null;
    this.settle(dt); this.rage(dt);
  }

  collide() {
    const s = this.s, R = BODY_R; s.x = clamp(s.x, -ROOM.x + R, ROOM.x - R); s.z = clamp(s.z, ROOM.back + R, ROOM.front - R);
    for (const t of BLOCKS) {
      const nx = clamp(s.x, t.x - t.w / 2, t.x + t.w / 2), nz = clamp(s.z, t.z - t.d / 2, t.z + t.d / 2), d = Math.hypot(s.x - nx, s.z - nz);
      if (d >= R) continue;
      if (d > 1e-6) { s.x = nx + (s.x - nx) / d * R; s.z = nz + (s.z - nz) / d * R; } else s.z = t.z + t.d / 2 + R;
    }
  }

  // Which parts are in the right place this instant?
  matching(m) {
    const s = this.s, near = side => Math.abs(wrap(Math.atan2(s.hands[side].y, s.hands[side].x) - Math.atan2(m[side][1], m[side][0]))) < DANCE.aim;
    return { left: near('left'), right: near('right'), head: Math.abs(s.lean - m.lean) < .45, legs: Math.hypot(s.x - m.tile[0], s.z - m.tile[1]) < DANCE.onTile };
  }
  next() {
    const s = this.s, round = Math.min(ROUNDS.length - 1, Math.floor(s.done / PER_ROUND));
    if (!this.bag.length) this.bag = MOVES.map(m => [this.rng(), m]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    const [name, left, right, lean] = this.bag.pop(), here = [clamp(Math.round(s.x), -FLOOR.x, FLOOR.x), clamp(Math.round(s.z), -FLOOR.z, FLOOR.z)]; let tile;
    do { tile = [clamp(here[0] + Math.floor(this.rng() * 5) - 2, -FLOOR.x, FLOOR.x), clamp(here[1] + Math.floor(this.rng() * 5) - 2, -FLOOR.z, FLOOR.z)]; } while (tile[0] === here[0] && tile[1] === here[1]);
    const from = Math.ceil(s.beat); s.move = { name, left, right, lean, tile, round, from, at: from + ROUNDS[round].beats, on: {} }; this.ok = {};
  }
  dance() {
    const s = this.s; if (!s.move) this.next();
    const m = s.move; m.on = this.matching(m);
    for (const p of PARTS) if (m.on[p] && s.beat > m.at - DANCE.early) this.ok[p] = true;
    if (s.beat < m.at + DANCE.late) return;
    const miss = PARTS.filter(p => !this.ok[p]), n = DANCE.missed[miss.length];
    s.done++; if (miss.length) s.falls++; else s.perfect++;
    this.suspect(n > 0 && !s.watcher.watching ? n * DANCE.lookingAway : n);
    s.last = { miss, name: m.name, beat: s.beat }; s.move = null; this.emit('danced', { miss, name: m.name });
    if (s.done >= s.need && s.sus < 100) { this.phase = 'won'; this.q = null; this.emit('won'); }
  }

  // Thaddeus wanders round the edge of the floor, stopping to watch.
  stroll(dt) {
    const s = this.s, w = s.watcher, d = Math.hypot(this.goal[0] - w.x, this.goal[1] - w.z); w.y = 0;
    if ((this.lookT -= dt) <= 0) { w.watching = !w.watching; this.lookT = (w.watching ? 5 : 3) + this.rng() * 3; }
    let face = Math.atan2(s.x - w.x, -(s.z - w.z));
    if (!w.watching && !this.q) {
      if (d < .1) { const side = Math.sign(w.x) || 1; this.goal = Math.abs(w.z + 3) < .3 ? [side * 4.9, 1.5 * this.rng()] : this.rng() < .5 ? [side * 4.9, -3] : [side * 4.9, 2.6 * this.rng()]; if (Math.abs(w.z + 3) < .3 && this.rng() < .6) this.goal = [-side * 4.9, -3]; }
      else { face = Math.atan2(this.goal[0] - w.x, -(this.goal[1] - w.z)); w.x += (this.goal[0] - w.x) / d * Math.min(d, 1.2 * dt); w.z += (this.goal[1] - w.z) / d * Math.min(d, 1.2 * dt); }
    }
    w.yaw += wrap(face - w.yaw) * Math.min(1, 6 * dt);
  }
  hidingSpot() { const { x, z, watcher: w, rage } = this.s, score = p => Math.hypot(p.x - x, p.z - z) - 1.5 * Math.hypot(p.x - w.x, p.z - w.z); return rage?.spot ?? HIDE.reduce((a, b) => (score(b) < score(a) ? b : a)); }
  hidden() { const s = this.s; return Math.hypot(s.x - s.rage.spot.x, s.z - s.rage.spot.z) < .7; }
  chase(dt, t) {
    const s = this.s, w = s.watcher, dx = s.x - w.x, dz = s.z - w.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, Math.min(DANCE.rageTop, DANCE.rageSpeed + DANCE.rageSpeedUp * t) * dt);
    w.yaw = Math.atan2(dx, -dz); w.x += dx / d * v; w.z += dz / d * v; this.goal = [Math.sign(w.x) * 4.9 || 4.9, 1.5];
    const b = BLOCKS.find(b => Math.abs(w.x - b.x) < b.w / 2 && Math.abs(w.z - b.z) < b.d / 2); w.y += ((b?.h ?? 0) - w.y) * Math.min(1, 10 * dt);
    return d < .62;
  }
}
