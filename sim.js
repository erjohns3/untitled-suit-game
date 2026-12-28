// Game rules. No networking and no drawing, so it can be tested on its own.
import { W, BODY, HIDE, roofH, handPt } from './public/world.js';

// ---- Tuning knobs: change these to make the game easier or harder ----
export const TUNE = {
  walkSpeed: 120, walkAccel: 480, climbSpeed: 85,
  tipping: 1.0,        // how eagerly the stack topples once it is leaning
  headPower: 1.7,      // how strongly the head can correct
  lurch: 0.003,        // wobble caused by starting and stopping
  damping: 1.4,        // higher = slower, more forgiving wobble
  wind: 0.45,
  fallCost: 30,        // suspicion when he sees you fall (half if he does not)
  fallAngle: 0.95,
  grabRadius: 42,
  looseSeconds: 14,    // un-nailed shingles slide off after this
  answerSeconds: 9,
  // Suspicion: each mistake bumps the bar, more so if it is already up. Behave and it fades.
  badAnswer: 30, silence: 24, goodAnswer: -10,
  stacking: 90,        // lower = mistakes made close together hurt more
  holdSeconds: 3,      // how long he stays wary before the bar starts to fade
  fadePerSecond: 2.5,
  // Rage: a full bar sends him after you. Reach the hiding spot or it is over.
  rageHeadStart: 2.8, rageSpeed: 70, rageSpeedUp: 5, rageTop: 135, afterHiding: 35,
};

// First option is the good answer; they are shuffled before being shown.
const QUESTIONS = [
  ['You been roofing long?', 'Twenty years, give or take.', 'Since recess.', 'What is a roof?'],
  ['Everything alright up there?', 'All going to plan, sir.', 'STOP STANDING ON MY HAND', 'We need a wee.'],
  ['Did your stomach just talk?', 'Skipped breakfast, sorry.', 'That is Kevin.', 'No it did not! said the stomach.'],
  ['Want a coffee?', 'Lovely. Milk, two sugars.', 'Mum says I am not allowed.', 'Four juice boxes please.'],
  ['You seem very tall.', 'Runs in the family.', 'There are four of us. I mean feet.', 'Thank you, we practised.'],
  ['How much do I owe you?', 'I will send an invoice.', 'One million sweets.', 'What is money?'],
  ['Got insurance, have you?', 'Fully covered.', 'I have a plaster with a dinosaur on it.', 'My dad does.'],
  ['See the game last night?', 'Do not get me started on that referee.', 'It was past our bedtime.', 'I was the goose.'],
  ['Is it meant to wobble like that?', 'Loosens the hips. Trade secret.', 'Tell the legs to stop!', 'Aaaaaaaah'],
  ['Married?', 'To the job, mate.', 'Ew.', 'I am nine.'],
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor(rng = Math.random) { this.rng = rng; this.phase = 'lobby'; this.reset(); }

  reset() {
    this.s = {
      x: 420, h: 0, mode: 'ground', vx: 0, th: 0, om: 0,
      hands: { left: { x: -35, h: -80 }, right: { x: 35, h: -80 } },
      holding: false,
      slots: W.slots.map(x => ({ x, s: 0, t: 0 })), // 0 empty, 1 loose, 2 nailed
      watcher: { x: 600, h: 0, watching: false, dir: 1 }, rage: null,
      wind: 0, sus: 0, time: 0, falls: 0,
    };
    this.inp = { walk: 0, climb: 0, lean: 0, left: { x: -35, h: -80 }, right: { x: 35, h: -80 } };
    this.q = null; this.deck = [];
    this.downT = 0; this.fallV = 0; this.fireCd = 0;
    this.lookT = 5; this.askT = 14; this.windT = 6; this.gustT = 0;
    this.events = []; this.calmT = 0;
  }

  start() { this.reset(); this.phase = 'play'; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  takeEvents() { const e = this.events; this.events = []; return e; }

  // Returning a role to neutral, e.g. when a player leaves.
  release(role) {
    if (role === 'head') this.inp.lean = 0;
    if (role === 'legs') this.inp.walk = this.inp.climb = 0;
  }

  input(role, m) {
    if (this.phase !== 'play' || !m) return;
    const n = v => (Number.isFinite(v) ? v : 0);
    if (role === 'legs') { this.inp.walk = Math.sign(n(m.walk)); this.inp.climb = Math.sign(n(m.climb)); }
    if (role === 'head') {
      if ('lean' in m) this.inp.lean = Math.sign(n(m.lean));
      if ('answer' in m) this.answer(m.answer);
    }
    if (role === 'left' || role === 'right') {
      if (m.aim) {
        let x = n(m.aim.x), h = n(m.aim.h); const d = Math.hypot(x, h);
        if (d > BODY.reach) { x *= BODY.reach / d; h *= BODY.reach / d; }
        this.inp[role] = { x, h };
      }
      if (m.act) role === 'left' ? this.grab() : this.fire();
    }
  }

  suspect(n) {
    if (n > 0) { this.calmT = TUNE.holdSeconds; if (n >= 1) n *= 1 + this.s.sus / TUNE.stacking; }
    this.s.sus = clamp(this.s.sus + n, 0, 100);
  }
  settle(dt) { if ((this.calmT -= dt) <= 0) this.suspect(-TUNE.fadePerSecond * dt); }

  answer(i) {
    if (!this.q || ![0, 1, 2].includes(i)) return;
    const good = i === this.q.right;
    this.suspect(good ? TUNE.goodAnswer : TUNE.badAnswer);
    this.emit('answer', { good, text: this.q.opts[i] });
    this.q = null;
  }

  grab() {
    const s = this.s; if (s.mode === 'down') return;
    const p = handPt(s, 'left');
    if (!s.holding) {
      if (Math.hypot(p.x - W.pile.x, p.h - W.pile.h) < TUNE.grabRadius + 15) { s.holding = true; this.emit('grab'); }
      else this.emit('miss');
      return;
    }
    const slot = s.slots.find(o => o.s === 0 && Math.hypot(p.x - o.x, p.h - roofH(o.x)) < TUNE.grabRadius);
    s.holding = false;
    if (slot) { slot.s = 1; slot.t = TUNE.looseSeconds; this.emit('place'); }
    else { this.emit('drop', { x: p.x, h: p.h }); this.suspect(s.watcher.watching ? 8 : 4); }
  }

  fire() {
    const s = this.s; if (s.mode === 'down' || this.fireCd > 0) return;
    this.fireCd = 0.35;
    const p = handPt(s, 'right');
    const slot = s.slots.find(o => o.s === 1 && Math.hypot(p.x - o.x, p.h - roofH(o.x)) < TUNE.grabRadius);
    if (slot) {
      slot.s = 2; this.emit('nail', { x: slot.x, h: roofH(slot.x) });
      if (s.slots.every(o => o.s === 2)) { this.phase = 'won'; this.emit('won'); }
    } else { this.emit('misfire', { x: p.x, h: p.h }); this.suspect(s.watcher.watching ? 8 : 4); }
  }

  fall(why) {
    const s = this.s; if (s.mode === 'down') return;
    if (s.mode !== 'ground') s.x = Math.min(s.x, 820);
    s.mode = 'down'; s.vx = 0; s.falls++; s.holding = false;
    s.th = (s.th < 0 ? -1 : 1) * 1.45; s.om = 0;
    this.downT = 2.2; this.fallV = 0;
    this.suspect(s.watcher.watching ? TUNE.fallCost : TUNE.fallCost / 2);
    this.emit('fall', { why });
  }

  step(dt) {
    if (this.phase !== 'play') return;
    const s = this.s, i = this.inp, T = TUNE;
    s.time += dt; this.fireCd = Math.max(0, this.fireCd - dt);

    if (s.mode === 'down') {
      this.fallV += 900 * dt; s.h = Math.max(0, s.h - this.fallV * dt);
      if (s.h === 0 && (this.downT -= dt) <= 0) { s.mode = 'ground'; s.th = 0; this.emit('up'); }
    } else this.move(dt);

    for (const side of ['left', 'right']) {
      const o = s.hands[side], k = Math.min(1, 12 * dt);
      o.x += (i[side].x - o.x) * k; o.h += (i[side].h - o.h) * k;
    }
    for (const o of s.slots) if (o.s === 1 && (o.t -= dt) <= 0) {
      o.s = 0; this.emit('slide', { x: o.x, h: roofH(o.x) }); this.suspect(10);
    }
    this.weather(dt); this.watcher(dt); this.settle(dt);
    this.rage(dt);
  }

  // Shared by both levels; each one says where to hide, how he runs and when he has you.
  rage(dt) {
    const s = this.s; if (this.phase !== 'play') return;
    if (!s.rage) {
      if (s.sus < 100) return;
      s.rage = { t: 0, spot: this.hidingSpot() }; this.q = null; s.watcher.watching = true; this.emit('rage'); return;
    }
    s.rage.t += dt; s.sus = 100; s.rage.spot = this.hidingSpot();
    if (this.hidden()) {
      s.rage = null; s.sus = TUNE.afterHiding; this.calmT = 0; this.askT = Math.max(this.askT, 8);
      s.watcher.watching = false; this.lookT = 5; this.emit('safe'); return;
    }
    if (s.rage.t > TUNE.rageHeadStart && this.chase(dt, s.rage.t - TUNE.rageHeadStart)) { this.phase = 'caught'; this.emit('caught'); }
  }
  hidingSpot() { return this.s.h > 100 ? HIDE.chimney : HIDE.bush; }
  hidden() { const s = this.s; return s.mode !== 'down' && s.mode !== 'ladder' && Math.abs(s.x - s.rage.spot.x) < 25; }
  chase(dt, t) {
    const s = this.s, w = s.watcher, d = Math.min(TUNE.rageTop, TUNE.rageSpeed + TUNE.rageSpeedUp * t) * dt, up = s.h > 100;
    const to = x => { w.dir = Math.sign(x - w.x) || w.dir; w.x += clamp(x - w.x, -d, d); return Math.abs(x - w.x) < 2; };
    const top = roofH(W.eave.x + 12);
    if (w.h >= top && (up || w.x > W.eave.x + 14)) { to(up ? s.x : W.eave.x + 12); w.h = roofH(Math.max(w.x, W.eave.x + 12)); }
    else if (up) { if (w.h > 0 || to(W.ladderX - 8)) { w.h = Math.min(top, w.h + d * .8); if (w.h >= top) w.x = W.eave.x + 12; } }
    else if (w.h > 0) { w.x = W.ladderX - 8; w.h = Math.max(0, w.h - d * 1.5); }
    else to(s.x);
    return Math.abs(w.x - s.x) < 32 && Math.abs(w.h - s.h) < 60;
  }

  move(dt) {
    const s = this.s, i = this.inp, T = TUNE;
    const old = s.vx;
    const want = s.mode === 'ladder' ? 0 : i.walk * T.walkSpeed;
    s.vx += clamp(want - s.vx, -T.walkAccel * dt, T.walkAccel * dt);
    s.x += s.vx * dt;

    if (s.mode === 'ground') {
      s.x = clamp(s.x, W.minX, W.maxGroundX);
      if (i.climb > 0 && Math.abs(s.x - W.ladderX) < 28) { s.mode = 'ladder'; s.x = W.ladderX; s.vx = 0; this.emit('ladder'); }
    } else if (s.mode === 'ladder') {
      s.h += i.climb * T.climbSpeed * dt;
      if (s.h >= W.eave.h) { s.mode = 'roof'; s.x = W.eave.x + 12; s.h = roofH(s.x); this.emit('roof'); }
      else if (s.h <= 0) { s.h = 0; if (i.climb < 0) s.mode = 'ground'; }
    } else {
      s.x = Math.min(s.x, W.ridge.x); s.h = roofH(s.x);
      if (i.climb < 0 && s.x < W.eave.x + 40) { s.mode = 'ladder'; s.x = W.ladderX; s.h = W.eave.h - 4; s.vx = 0; }
      else if (s.x < W.eave.x - 4) return this.fall('edge');
    }

    // Balance: an upside-down pendulum that settles when everyone stands still.
    const calm = Math.abs(s.th) < 0.1 && Math.abs(s.vx) < 5 && !i.lean;
    const grip = s.mode === 'ladder' ? 0.55 : 1;
    const pull = (s.hands.left.x + s.hands.right.x) / BODY.reach * 0.12 + (s.holding ? -0.1 : 0);
    const push = (calm ? -3 * s.th : T.tipping * Math.sin(s.th)) + i.lean * T.headPower
      + (s.wind * T.wind + pull) * grip + (this.rng() - 0.5) * 1.2 * grip;
    s.om += push * dt - (s.vx - old) * T.lurch;
    s.om -= s.om * (calm ? 2 : T.damping) * dt;
    s.th += s.om * dt;
    if (Math.abs(s.th) > T.fallAngle) this.fall('wobble');
  }

  weather(dt) {
    const s = this.s;
    if (this.gustT > 0) { if ((this.gustT -= dt) <= 0) s.wind = 0; return; }
    if ((this.windT -= dt) > 0) return;
    this.windT = 6 + this.rng() * 6;
    if (s.h < 100) return; // sheltered near the ground
    s.wind = this.rng() < 0.5 ? -1 : 1; this.gustT = 1.6; this.emit('gust', { dir: s.wind });
  }

  watcher(dt) {
    const s = this.s, w = s.watcher; if (s.rage) return;
    if (w.h > 0) { w.h = 0; w.x = 760; }
    if ((this.lookT -= dt) <= 0) {
      w.watching = !w.watching; this.lookT = (w.watching ? 5 : 3.5) + this.rng() * 3;
      if (w.watching) this.emit('look');
    }
    if (!w.watching) {
      w.x += w.dir * 35 * dt;
      if (w.x > 760) w.dir = -1; if (w.x < 420) w.dir = 1;
    }
    if (s.mode !== 'down') {
      const lean = Math.abs(s.th);
      if (w.watching && lean > 0.32) this.suspect((lean - 0.32) * 32 * dt);
    }
    this.chat(dt, w.watching && s.mode !== 'down', QUESTIONS);
  }

  // Thaddeus asks something now and then; the head has to answer in time.
  chat(dt, canAsk, questions) {
    if (this.q) {
      if ((this.q.t -= dt) <= 0) { this.q = null; this.suspect(TUNE.silence); this.emit('silence'); }
    } else if ((this.askT -= dt) <= 0 && canAsk) {
      this.askT = 15 + this.rng() * 8;
      if (!this.deck.length) this.deck = questions.map(q => [this.rng(), q]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
      const [text, ...opts] = this.deck.pop(), good = opts[0];
      for (let k = 2; k > 0; k--) { const j = Math.floor(this.rng() * (k + 1)); [opts[k], opts[j]] = [opts[j], opts[k]]; }
      this.q = { text, opts, right: opts.indexOf(good), t: TUNE.answerSeconds };
      this.emit('question');
    }
  }

  get level() { return 'roof'; }

  snapshot() {
    const q = this.q && { text: this.q.text, opts: this.q.opts, t: this.q.t, of: TUNE.answerSeconds };
    return { level: this.level, phase: this.phase, s: this.s, q };
  }
}
