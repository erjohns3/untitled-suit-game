// Original soundtrack, played live by the browser. 140 BPM half-time dubstep in F minor.
// The music follows Thaddeus: 0 sneaks while he is fooled, 1 builds as he starts to wonder,
// 2 drops when he is suspicious. The bass wobbles faster the worse things get.
export const CUE = { wonder: 7, drop: 18, calm: 6 }; // suspicion, out of 100
export function nextSection(now, sus) {
  if (sus >= CUE.drop || (now === 2 && sus >= CUE.calm)) return 2; // once dropped, it stays until he settles
  return sus >= CUE.wonder ? 1 : 0;
}
// The drop starts low and muffled, and swells to full volume as the bar reaches the red.
export const swell = sus => ({ gain: .3 + .9 * Math.min(1, sus / 90) ** .8, tone: Math.min(18000, 1100 * 20 ** (sus / 70)) });
// The whole track speeds up with the bar: 140 beats a minute when calm, 185 in the red.
export const tempo = sus => 140 + 45 * Math.max(0, Math.min(1, sus / 100));
const STEP = 60 / 140 / 4;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const PLUCK = [ // tiptoe tune, one row per bar, null = rest
  [65, , , 68, , , 72, , 71, , 72, , , , 68, ,], [65, , , 68, , , 72, , 75, , 74, , 71, , , ,],
  [63, , , 67, , , 70, , 69, , 70, , , , 67, ,], [61, , 65, , 68, , 65, , 64, , 67, , 70, , 67, ,],
];
const BASS = [[29, 29, 29, 32], [29, 29, 36, 35], [27, 27, 27, 31], [25, 25, 28, 24]]; // one note per beat
const WUBS = [[2, 2, 4, 1], [3, 3, 2, 4], [2, 4, 1, 3], [4, 4, 6, 8]];                 // wobbles per beat

export function makeMusic(ctx, out = ctx.destination) {
  const master = ctx.createGain(), tone = ctx.createBiquadFilter(), squash = ctx.createDynamicsCompressor(), duck = ctx.createGain(), level = ctx.createGain(), veil = ctx.createBiquadFilter();
  master.gain.value = .5; tone.type = 'lowpass'; tone.frequency.value = 18000;
  squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = .004; squash.release.value = .12;
  duck.connect(tone); veil.type = 'lowpass'; veil.frequency.value = 18000;
  tone.connect(squash).connect(veil).connect(level).connect(master).connect(out);
  const drums = ctx.createGain(); drums.connect(tone);
  const dirt = ctx.createWaveShaper(); dirt.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 4)); dirt.oversample = '2x';
  const growl = ctx.createGain(); growl.gain.value = .42; dirt.connect(growl).connect(duck);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  function osc(type, f, t, len, vol, to, dest, slideTo, slide = len) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + slide);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(to, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + .02);
  }
  function hiss(t, len, vol, type, f, f2) {
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true;
    q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + len);
    if (f2 > f) { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + len); } else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); }
    s.connect(q).connect(g).connect(drums); s.start(t, Math.random() * .5); s.stop(t + len + .02);
  }
  const dip = t => { duck.gain.setValueAtTime(.25, t); duck.gain.linearRampToValueAtTime(1, t + .16); };
  const kick = (t, v = .9) => { osc('sine', 170, t, .28, v, .001, drums, 42, .09); dip(t); };
  const snare = (t, v = .7) => { hiss(t, .2, v, 'highpass', 1300); osc('triangle', 230, t, .14, v * .8, .001, drums, 150); dip(t); };
  const pluck = (n, t, v) => { osc('triangle', hz(n), t, .16, v, .001, duck); osc('square', hz(n + 12), t, .05, v * .18, .001, duck); };

  let pace = STEP; // seconds per sixteenth note, right now
  // One beat of wobble bass: saws through a filter that opens and shuts `wubs` times.
  function wobble(n, wubs, t) {
    const len = pace * 4, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 9;
    f.frequency.setValueAtTime(110, t);
    for (let i = 0; i < wubs; i++) { const a = t + len * i / wubs, w = len / wubs; f.frequency.exponentialRampToValueAtTime(1500 + wubs * 160, a + w * .45); f.frequency.exponentialRampToValueAtTime(110, a + w * .98); }
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.5, t + .008); g.gain.setValueAtTime(.5, t + len - .02); g.gain.linearRampToValueAtTime(.001, t + len);
    for (const [type, cents, up] of [['sawtooth', -9, 12], ['sawtooth', 9, 12], ['square', 0, 0]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz(n + up); o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + len); }
    f.connect(g).connect(dirt); osc('sine', hz(n), t, len, .55, .3, duck);
  }

  // Everything that sounds on one sixteenth note.
  function play(step, t, section, extra = 0) {
    const i = step % 16, bar = Math.floor(step / 16) % 4;
    if (section === 0) {
      const n = PLUCK[bar][i]; if (n) pluck(n, t, .5);
      if (i % 8 === 0) osc('sine', hz(BASS[bar][0] + (i ? 7 : 0)), t, .3, .6, .001, duck);
      if (i === 8) hiss(t, .06, .22, 'bandpass', 1900); if (i % 4 === 2) hiss(t, .03, .07, 'highpass', 8000);
    } else if (section === 1) {
      if (i === 0) hiss(t, pace * 16, .22, 'bandpass', 300, 6000);
      if (i % (i < 8 ? 4 : i < 12 ? 2 : 1) === 0) snare(t, .16 + i * .018);
      if (i % 2 === 0) pluck(65 + i / 2, t, .2);
    } else {
      if (i === 0 || i === 6 || (bar % 2 && i === 11)) kick(t);
      if (i === 8) snare(t);
      if (i % 2 === 0) hiss(t, i === 14 ? .12 : .035, .13, 'highpass', 8500);
      if (i % 4 === 0) wobble(BASS[bar][i / 4], Math.min(8, WUBS[bar][i / 4] + extra), t);
      if (i === 0 && bar === 0) hiss(t, 1.1, .28, 'highpass', 5000);
      const n = PLUCK[bar][i]; if (n && bar % 2) pluck(n + 12, t, .1);
    }
  }

  // Disco: four on the floor under the same tune, until Thaddeus gets suspicious and it drops.
  function disco(step, t) {
    const i = step % 16, bar = Math.floor(step / 16) % 4, n = PLUCK[bar][i];
    if (i % 4 === 0) kick(t, .8); if (i % 8 === 4) snare(t, .42); if (i % 4 === 2) hiss(t, .07, .2, 'highpass', 8000); else hiss(t, .02, .05, 'highpass', 9500);
    if (i % 2 === 0) { const b = hz(BASS[bar][Math.floor(i / 4)] + (i % 4 === 2 ? 24 : 12)); osc('sawtooth', b, t, .13, .3, .001, duck); osc('sine', b, t, .15, .4, .001, duck); }
    if (n) pluck(n + 12, t, .32); if (i === 10 || i === 13) for (const k of [0, 3, 7]) osc('square', hz(BASS[bar][0] + 36 + k), t, .09, .06, .001, duck);
  }

  let step = 0, next = 0, section = 0, st = null, on = true, hush = false;
  function tick() {
    if (!on || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .15) {
      pace = 60 / tempo(st?.phase === 'play' ? st.sus : 0) / 4;
      const want = nextSection(section === 3 ? 0 : section, st?.phase === 'play' ? st.sus : 0);
      // The drop is a warning, so it lands on the very next beat. Everything else waits for the bar.
      if (st?.beat !== undefined) { // the disco: every step sits on the dance floor's own beat
        const at = k => st.heard + (k / 4 - st.beat) * 60 / st.bpm; step = Math.max(step, 0);
        if (Math.abs(at(step) - next) > pace * 1.5) step = Math.max(0, Math.ceil(((next - st.heard) * st.bpm / 60 + st.beat) * 4));
        const t = Math.max(at(step), ctx.currentTime + .005); if (t > ctx.currentTime + .15) break;
        section = want === 2 ? 2 : 3; if (!hush) section === 2 ? play(step, t, 2, Math.floor(st.sus / 30)) : disco(step, t); step++; next = t + 60 / st.bpm / 4; continue;
      }
      if (section === 3) { section = 0; step = 0; }
      if (want !== section && (step % 16 === 0 || (want === 2 && step % 4 === 0))) { section = want; step = 0; }
      if (!hush) play(step, next, section, Math.min(4, Math.floor((st?.wobble || 0) * 7) + Math.floor((st?.sus || 0) / 30)));
      step++; next += pace;
    }
  }
  return {
    play, STEP, start: () => setInterval(tick, 25),
    state(v) {
      st = v; v.heard = ctx.currentTime; hush = v.phase === 'caught';
      const w = section === 2 && v.phase === 'play' ? swell(v.sus) : { gain: 1, tone: 18000 }, t = ctx.currentTime;
      level.gain.setTargetAtTime(w.gain, t, .12); veil.frequency.setTargetAtTime(w.tone, t, .12);
    },
    // The record gets sat on: muffle everything, then let it come back.
    muffle() { const f = tone.frequency, t = ctx.currentTime; f.cancelScheduledValues(t); f.setValueAtTime(18000, t); f.exponentialRampToValueAtTime(160, t + .25); f.setValueAtTime(160, t + 1.6); f.exponentialRampToValueAtTime(18000, t + 2.4); },
    enable(v) { on = v; master.gain.setTargetAtTime(v ? .5 : 0, ctx.currentTime, .03); },
    get section() { return section; },
  };
}
