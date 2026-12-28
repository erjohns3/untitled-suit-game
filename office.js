// Rules for the first-person office level. Same shape as Game in sim.js, so the server treats them alike.
import { Game, TUNE } from './sim.js';
import { ROOM, BLOCKS, ITEMS, STATIONS, HIDE, LANES, REACH, BODY_R, tableAt, blockAt, nextTo, nearestLane, hand } from './public/office-world.js';

export const OFFICE = {
  walk: 2.3, turn: 1.7, look: 1.3, swing: 1.5, lift: .9,
  squeeze: .16,     // how close to the item both hands must get to pick it up
  slip: .32,        // how far they can drift apart before it drops
  uneven: .35,      // how different the hand heights can be before it drops
  goalSize: .55, dropCost: 32, bumpCost: 12, shoveCost: 18, typoCost: 9, slamCost: 14,
  onDot: .19,       // how close a hand must stay to its dot at the whiteboard
  panic: 1.35,      // how much faster the legs go while he is chasing you
  rageSpeed: 1.8, rageSpeedUp: .12, rageTop: 3.1,
};
const QUESTIONS = [
  ['Morning! Good weekend?', 'Too short, as always.', 'I lost a tooth!', 'What is a weekend?'],
  ['Did you get my email?', 'It is top of my list.', 'We are not allowed email.', 'What is your username?'],
  ['Have you lost weight?', 'New suit.', 'Kevin stayed home.', 'We had smaller lunches.'],
  ['Can you make the 3 o’clock?', 'Wouldn’t miss it.', 'That is nap time.', 'Which one of us?'],
  ['How are the numbers looking?', 'Trending upwards.', 'I can count to a hundred.', 'Seven is the best one.'],
  ['Who are you talking to down there?', 'Hands-free call.', 'The legs.', 'NOBODY'],
  ['Working late tonight?', 'You know how it is.', 'Bedtime is eight.', 'Mum picks us up at five.'],
  ['Is that crayon on your tie?', 'Whiteboard marker.', 'It is a dinosaur.', 'Do you like it?'],
  ['Any plans for lunch?', 'Eating at my desk.', 'Four small sandwiches.', 'Trading a yoghurt for crisps.'],
];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), signOf = side => (side === 'left' ? -1 : 1), other = side => (side === 'left' ? 'right' : 'left');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Office extends Game {
  get level() { return 'office'; }

  reset() {
    super.reset();
    this.s = {
      x: 0, z: 4.6, yaw: 0, v: 0, vx: 0, vz: 0, look: { pitch: -.15 },
      hands: { left: { a: -.75, y: .95 }, right: { a: .75, y: .95 } },
      items: ITEMS.map(i => ({ id: i.id, ...i.home, y: this.top(i.home) + i.h / 2, yaw: 0, at: 'rest' })),
      tasks: STATIONS.map(t => ({ id: t.id, n: 0, done: false, side: null, up: { left: false, right: false }, open: false, k: 1, dwell: 0, t: 0 })), at: null, marks: [],
      held: null, watcher: { x: -4.8, z: 3.2, yaw: 0, y: 0, watching: false }, rage: null,
      sus: 0, time: 0, falls: 0,
    };
    this.inp = { legs: { strafe: 0, go: 0 }, head: { yaw: 0, pitch: 0 }, left: { swing: 0, lift: 0 }, right: { swing: 0, lift: 0 } };
    this.bumpT = 0; this.stop = 5; this.askT = 12;
  }
  checkWin() { const s = this.s; if (s.items.every(i => i.at === 'done') && s.tasks.every(t => t.done)) { this.phase = 'won'; this.q = null; this.emit('won'); } }
  top(p) { return tableAt(p.x, p.z)?.h ?? 0; }

  release(role) { for (const k in this.inp[role]) this.inp[role][k] = 0; }
  input(role, m) {
    if (this.phase !== 'play' || !m || typeof m !== 'object') return;
    if (role === 'head' && 'answer' in m) return this.answer(m.answer);
    for (const k in this.inp[role]) if (Number.isFinite(m[k])) this.inp[role][k] = clamp(m[k], -1, 1);
  }

  step(dt) {
    if (this.phase !== 'play') return;
    const s = this.s, i = this.inp, O = OFFICE;
    s.time += dt; this.bumpT -= dt;
    // The head turns the whole body; the legs only step forward, back and sideways from there.
    s.yaw += i.head.yaw * O.turn * dt;
    s.look.pitch = clamp(s.look.pitch + i.head.pitch * O.look * dt, -1.1, .7);
    const { go, strafe } = i.legs, k = O.walk * (s.rage ? O.panic : 1) / Math.max(1, Math.hypot(go, strafe)), sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    const dx = (sin * go + cos * strafe) * k - s.vx, dz = (sin * strafe - cos * go) * k - s.vz, step = Math.min(1, 8 * dt / (Math.hypot(dx, dz) || 1));
    s.vx += dx * step; s.vz += dz * step; s.v = Math.hypot(s.vx, s.vz);
    s.x += s.vx * dt; s.z += s.vz * dt;
    this.collide();

    for (const side of ['left', 'right']) {
      const h = s.hands[side], sign = side === 'left' ? -1 : 1;
      h.a = clamp(h.a + i[side].swing * O.swing * dt, sign < 0 ? -1.25 : -.25, sign < 0 ? .25 : 1.25);
      h.y = clamp(h.y + i[side].lift * O.lift * dt, .55, 1.7);
    }
    this.carry(dt); this.work(dt); this.coworker(dt);
    if (!s.rage) this.chat(dt, Math.hypot(s.x - s.watcher.x, s.z - s.watcher.z) < 4, QUESTIONS);
    this.settle(dt);
    this.rage(dt);
  }

  // The plant that is the better bet: near you, far from him. Fixed once he starts running.
  hidingSpot() {
    const { x, z, watcher: w, rage } = this.s, score = p => Math.hypot(p.x - x, p.z - z) - 1.5 * Math.hypot(p.x - w.x, p.z - w.z);
    return rage?.spot ?? HIDE.reduce((a, b) => (score(b) < score(a) ? b : a));
  }
  hidden() { const s = this.s; return Math.hypot(s.x - s.rage.spot.x, s.z - s.rage.spot.z) < .75; }
  chase(dt, t) { // straight at you, over the furniture
    const s = this.s, w = s.watcher, O = OFFICE, dx = s.x - w.x, dz = s.z - w.z, d = Math.hypot(dx, dz) || 1, v = Math.min(O.rageTop, O.rageSpeed + O.rageSpeedUp * t) * dt;
    w.yaw = Math.atan2(dx, -dz); w.x += dx / d * Math.min(v, d); w.z += dz / d * Math.min(v, d);
    w.y += ((blockAt(w.x, w.z)?.h ?? 0) - w.y) * Math.min(1, 10 * dt);
    return d < .62;
  }

  collide() {
    const s = this.s, x = s.x, z = s.z, R = BODY_R;
    s.x = clamp(s.x, -ROOM.x + R, ROOM.x - R); s.z = clamp(s.z, -ROOM.z + R, ROOM.z - R);
    for (const t of BLOCKS) {
      const nx = clamp(s.x, t.x - t.w / 2, t.x + t.w / 2), nz = clamp(s.z, t.z - t.d / 2, t.z + t.d / 2), d = Math.hypot(s.x - nx, s.z - nz);
      if (d >= R) continue;
      if (d > 1e-6) { s.x = nx + (s.x - nx) / d * R; s.z = nz + (s.z - nz) / d * R; } else s.z = t.z + t.d / 2 + R;
    }
    const pushed = Math.hypot(s.x - x, s.z - z);
    if (pushed > .015 && Math.abs(s.v) > 1.2 && this.bumpT <= 0) { this.bumpT = 1; s.vx *= .2; s.vz *= .2; this.suspect(OFFICE.bumpCost); this.emit('bump'); }
  }

  carry(dt) {
    const s = this.s, L = s.hands.left, R = s.hands.right, l = hand(s, 'left'), r = hand(s, 'right');
    const mid = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: (l.z + r.z) / 2 };
    const gap = 2 * REACH * Math.sin((R.a - L.a) / 2);
    for (const o of s.items) if (o.at === 'fall') {
      o.v = (o.v || 0) + 9.8 * dt; o.y -= o.v * dt;
      if (o.y <= .05) { const d = ITEMS.find(i => i.id === o.id); Object.assign(o, d.home, { y: this.top(d.home) + d.h / 2, at: 'rest', yaw: 0, v: 0 }); s.falls++; this.suspect(OFFICE.dropCost); this.emit('crash', { name: d.name }); }
    }
    if (!s.held) {
      if (R.a <= L.a) return;
      for (const o of s.items) {
        const d = ITEMS.find(i => i.id === o.id);
        if (o.at !== 'rest' || gap > d.w + OFFICE.squeeze || Math.hypot(o.x - mid.x, o.z - mid.z) > .2 || Math.abs(l.y - o.y) > .2 || Math.abs(r.y - o.y) > .2) continue;
        s.held = o.id; o.at = 'held'; this.emit('lift', { name: d.name, to: d.to }); break;
      }
      return;
    }
    const o = s.items.find(i => i.id === s.held), d = ITEMS.find(i => i.id === s.held);
    if (gap > d.w + OFFICE.slip || Math.abs(L.y - R.y) > (d.uneven ?? OFFICE.uneven)) {
      s.held = null; const top = this.top(o);
      if (top && o.y > top - .1) {
        o.y = top + d.h / 2;
        if (Math.hypot(o.x - d.goal.x, o.z - d.goal.z) < OFFICE.goalSize) {
          Object.assign(o, d.goal, { at: 'done' }); this.suspect(-10); this.emit('done', { name: d.name });
          this.checkWin();
        } else { o.at = 'rest'; this.emit('set'); }
      } else { o.at = 'fall'; o.v = 0; }
      return;
    }
    if (gap < d.w) { const push = (Math.asin(d.w / 2 / REACH) * 2 - (R.a - L.a)) / 2; R.a += push; L.a -= push; }
    // Things cannot be carried through a table top.
    const floor = this.top(mid) ? this.top(mid) + d.h / 2 : 0, low = floor - mid.y;
    if (low > 0) { L.y += low; R.y += low; mid.y += low; }
    Object.assign(o, mid, { yaw: s.yaw });
  }

  // The jobs that keep both arms busy. s.marks says where each hand should be, for drawing.
  work(dt) {
    const s = this.s, i = this.inp, O = OFFICE; s.at = null; s.marks = [];
    if (s.held || s.rage) return;
    const st = STATIONS.find(t => Math.hypot(t.x - s.x, t.z - s.z) < .55 && Math.abs(wrap(t.face - s.yaw)) < .5), t = st && s.tasks.find(t => t.id === st.id);
    if (!st || t.done) return;
    s.at = st.id;
    // Close enough? Then settle onto the mark, unless legs or head are steering.
    const pull = Math.min(1, 6 * dt);
    if (!i.legs.go && !i.legs.strafe) { s.x += (st.x - s.x) * pull; s.z += (st.z - s.z) * pull; }
    if (!i.head.yaw) s.yaw += wrap(st.face - s.yaw) * pull;
    if (!i.head.pitch) s.look.pitch += (st.pitch - s.look.pitch) * pull * .6;
    this[st.id](t, dt);
    if (t.n >= st.need) { t.done = true; s.at = null; s.marks = []; this.suspect(-10); this.emit('task', { name: st.name }); this.checkWin(); }
  }
  type(t) {
    const s = this.s; t.side ??= this.rng() < .5 ? 'left' : 'right';
    for (const side of ['left', 'right']) {
      const h = s.hands[side]; if (h.y > .97) t.up[side] = true;
      if (!t.up[side] || h.y > .86 || Math.abs(h.a) > .7) continue;
      t.up[side] = false;
      if (side === t.side) { t.n++; t.side = this.rng() < .5 ? 'left' : 'right'; this.emit('key'); }
      else { t.n = Math.max(0, t.n - 1); this.suspect(OFFICE.typoCost); this.emit('typo'); }
    }
    s.marks = [{ side: t.side, a: signOf(t.side) * .3, y: t.up[t.side] ? .82 : 1.05, on: t.up[t.side], text: t.up[t.side] ? 'HIT' : 'UP' }];
  }
  copy(t, dt) {
    const s = this.s, holder = t.n < 3 ? 'left' : 'right', press = other(holder), h = s.hands[holder], p = s.hands[press];
    if (t.side !== holder) { t.side = holder; t.open = false; t.dwell = 0; } // half way, the arms swap
    if (h.y > 1.3) t.open = true;
    else if (t.open && h.y < 1.18) { t.open = false; t.n = Math.max(t.n < 3 ? 0 : 3, t.n - 1); this.suspect(OFFICE.slamCost); this.emit('slam'); }
    const a = signOf(press) * [.12, .48, .84][t.k], near = Math.hypot((p.a - a) * REACH, p.y - .95) < .14;
    t.dwell = t.open && near ? t.dwell + dt : 0;
    if (t.dwell > .2) { t.n++; t.dwell = 0; t.k = (t.k + 1 + Math.floor(this.rng() * 2)) % 3; this.emit('key'); }
    s.marks = [{ side: holder, a: signOf(holder) * .5, y: 1.4, on: t.open, text: 'HOLD UP' }];
    if (t.open) s.marks.push({ side: press, a, y: .95, on: near, text: 'PRESS' });
  }
  chart(t, dt) {
    const s = this.s; t.t += dt;
    s.marks = ['left', 'right'].map(side => {
      const k = signOf(side), a = k * .42 + .22 * Math.sin(t.t * (k < 0 ? .9 : 1.1) + k), y = 1.36 + .17 * Math.sin(t.t * (k < 0 ? 1.2 : .8) + 1), h = s.hands[side];
      return { side, a, y, on: Math.hypot((h.a - a) * REACH, h.y - y) < OFFICE.onDot, text: '' };
    });
    if (s.marks.every(m => m.on)) t.n += dt;
  }

  coworker(dt) {
    if (this.s.rage) { this.lost = true; return; }
    if (this.lost) { this.lost = false; this.stop = nearestLane(this.s.watcher); }
    this.s.watcher.y = 0;
    const s = this.s, w = s.watcher, [tx, tz] = LANES.at[this.stop];
    const dx = s.x - w.x, dz = s.z - w.z, near = Math.hypot(dx, dz);
    if ((this.lookT -= dt) <= 0) { w.watching = !w.watching; this.lookT = (w.watching ? 4 : 5) + this.rng() * 3; }
    let face = Math.atan2(dx, -dz);
    if (!w.watching && !this.q && near > 1.15) { // he waits rather than walking into you
      const d = Math.hypot(tx - w.x, tz - w.z);
      if (d > .1) { face = Math.atan2(tx - w.x, -(tz - w.z)); w.x += (tx - w.x) / d * 1.1 * dt; w.z += (tz - w.z) / d * 1.1 * dt; }
      else { const ways = nextTo(this.stop).filter(n => n !== this.came); face = w.yaw; this.came = this.stop; this.stop = ways[Math.floor(this.rng() * ways.length)] ?? nextTo(this.stop)[0]; }
    }
    let turn = face - w.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); w.yaw += turn * Math.min(1, 6 * dt);
    if (near < .7) { // he steps aside, but he does not like it
      const k = (.7 - near) / (near || 1); w.x = clamp(w.x - dx * k, -ROOM.x + .4, ROOM.x - .4); w.z = clamp(w.z - dz * k, -ROOM.z + .4, ROOM.z - .4);
      if (this.bumpT <= 0 && s.v > .5 && (s.vx * -dx + s.vz * -dz) / (near || 1) > .4) { this.bumpT = 2; this.suspect(OFFICE.shoveCost); this.emit('shove'); }
    }
  }
}
