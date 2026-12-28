import { ROLES, BODY, bodyPt, handPt } from './world.js';
import { Room, TICK } from './room.js';
import { makeWorld } from './scene.js';
import { makeMusic } from './music.js';
import { makeOffice } from './office-scene.js';
import { makeDance } from './dance-scene.js';
import { ROUNDS, PER_ROUND } from './dance-world.js';
import { ITEMS, STATIONS, REACH, hand as officeHand } from './office-world.js';

const $ = s => document.querySelector(s);
const INFO = {
  head: ['Head', 'Sees the garden, but not your own body. Balance the stack and talk your way out of trouble.', 'Stick to lean or look, D-pad to answer'],
  left: ['Left arm', 'Peeks through a buttonhole. Picks up shingles and lays them on the yellow gaps.', 'Stick to reach, bottom button to grab or let go'],
  right: ['Right arm', 'Peeks through a buttonhole. Has been trusted with a nail gun.', 'Stick to reach, bottom button to fire'],
  legs: ['Legs', 'Sees ankles. Walks and climbs wherever the head says.', 'Left stick to walk and climb'],
};

// ---- Room and connection ----
// The Node server marks the page as online. Anywhere else, such as GitHub Pages, the page runs the game itself.
const online = 'online' in document.documentElement.dataset;
const url = new URL(location.href);
let code = (url.searchParams.get('room') || '').toUpperCase();
if (online && !/^[A-Z0-9]{3,8}$/.test(code)) {
  code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
  url.searchParams.set('room', code); history.replaceState(null, '', url);
}
let ws, solo, myId, room = { roles: {}, players: [], peep: true }, prev, cur, curAt = 0, refused = false;
const send = m => { if (solo) solo(JSON.stringify(m)); else if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const input = (role, d) => send({ type: 'input', role, d });
const mine = r => room.roles[r]?.id === myId && myId !== undefined;
const myRoles = () => ROLES.filter(mine);
// Holding all four jobs means everyone is round one computer: one shared view, no peepholes.
const inOffice = () => cur?.level === 'office', inDance = () => cur?.level === 'dance';
const LEVELS = ['office', 'roof', 'dance'];
const oneScreen = () => myRoles().length === 4;

function playHere() {
  const here = new Room(), me = here.join(1, text => queueMicrotask(() => hear(text)));
  solo = text => here.receive(me, text);
  setInterval(() => here.step(), 1000 / TICK);
}
function hear(text) {
  const m = JSON.parse(text);
  if (m.type === 'hello') myId = m.id;
  if (m.type === 'room') { room = m; sent = {}; ui(); }
  if (m.type === 'state') {
    const before = cur?.phase + cur?.level; prev = cur; cur = m; curAt = performance.now(); music?.state({ phase: m.phase, sus: m.s.sus, wobble: Math.abs(m.s.th || 0), ...(m.level === 'dance' && m.phase === 'play' ? { beat: m.s.beat, bpm: m.s.bpm } : {}) });
    m.ev.forEach(happen); if (before !== m.phase + m.level) ui(); hud();
  }
}
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${code}`);
  ws.onopen = () => { if (cur) return location.reload(); send({ type: 'name', name: $('#name').value }); }; // the server restarted: pick up any new version
  ws.onmessage = e => hear(e.data);
  ws.onclose = e => {
    if (e.code >= 4000) { refused = true; toast(e.reason, 1e6); return; }
    toast('Lost the connection. Trying again…', 3000); setTimeout(connect, 1500);
  };
}

// ---- Words and noises ----
const WARY = ['Hmm.', 'What was that?', 'Everything all right?', 'Huh. Odd.', 'Did your knee just talk?'], ANGRY = ['I am watching you.', 'What is going ON?', 'You are very wobbly.', 'How old are you?', 'I KNEW IT. Almost.'];
let said = { until: 0 };
let toastT, caughtAt = -1e9;
const FINALE = 2100; // how long the ending plays before the menu comes back
const finale = () => (cur?.phase === 'caught' ? (performance.now() - caughtAt) / 1000 : undefined);
const mood = sus => (sus >= 55 ? '?!' : sus >= 12 ? '?' : ''); // the bubble over Thaddeus's head
function toast(text, ms = 2200) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
let audio, music, musicOn = localStorage.getItem('suit-music') !== 'off';
function wakeAudio() { // browsers only allow sound after a click or key press
  if (!audio) { audio = new AudioContext(); music = makeMusic(audio); music.enable(musicOn); music.start(); }
  if (!document.hidden) audio.resume();
  $('#sound').hidden = true;
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, wakeAudio);
document.addEventListener('visibilitychange', () => { if (document.hidden) audio?.suspend(); else audio?.resume(); });
const musicLabel = () => { $('#music').textContent = musicOn ? 'Music: on' : 'Music: off'; }; musicLabel();
function toggleMusic() { musicOn = !musicOn; localStorage.setItem('suit-music', musicOn ? 'on' : 'off'); music?.enable(musicOn); musicLabel(); }
$('#music').onclick = e => { toggleMusic(); e.currentTarget.blur(); };
function beep(from, to = from, len = .12, type = 'triangle', vol = .12) {
  if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(); o.stop(t + len);
}
function happen(e) {
  const C = world.C;
  ({
    grab: () => { toast('Got a shingle'); beep(300, 500); },
    miss: () => beep(180, 140, .08),
    place: () => { toast('Shingle down. Nail it before it slides!'); beep(500, 380); },
    drop: () => { toast('Dropped it'); world.burst(e.x, e.h, C.shingle, 4); beep(300, 90, .3); },
    nail: () => { toast('Nailed it'); world.burst(e.x, e.h, 0xffd84a); beep(900, 200, .09, 'square'); },
    misfire: () => { world.burst(e.x, e.h, C.white, 3); beep(700, 120, .12, 'square'); },
    slide: () => { toast('A loose shingle slid off the roof'); world.burst(e.x, e.h, C.shingle); beep(400, 80, .5); },
    fall: () => { music?.muffle(); toast(e.why === 'edge' ? 'The legs walked off the roof' : 'Kids down! Restacking…'); beep(500, 60, .7, 'sawtooth'); },
    ladder: () => beep(350, 420, .08), roof: () => { toast('On the roof'); beep(420, 700, .2); },
    gust: () => toast(e.dir > 0 ? 'Wind! Blowing right →' : 'Wind! ← Blowing left'),
    lift: () => { toast(`Got the ${e.name.toLowerCase()}! Next stop: ${e.to}`, 3000); beep(300, 520); }, set: () => { toast('Put it down'); beep(400, 300); },
    done: () => { toast(`${e.name} delivered!`); beep(600, 1000, .25); }, crash: () => { toast(`${e.name} hit the floor. Back where it came from!`); music?.muffle(); beep(300, 60, .5, 'sawtooth'); },
    bump: () => { toast('Bump!', 900); beep(140, 70, .15); }, shove: () => { toast('You walked into Thaddeus'); beep(200, 120, .2); },
    question: () => { if (!mine('head')) toast('Thaddeus is asking something. Quiet down there!'); beep(520, 660, .2, 'sine'); },
    answer: () => { toast(`“${e.text}”  ${e.good ? 'He buys it.' : 'He squints at you.'}`, 3200); beep(e.good ? 600 : 220, e.good ? 800 : 130, .25); },
    danced: () => { if (!e.miss.length) { beep(700, 1400, .18); return; } beep(160, 90, .25, 'sawtooth'); e.miss.forEach(r => { const i = ownerOf(r); if (i >= 0) rumble(i, 250); }); },
    rage: () => { toast('HE’S LOST IT! Run to the green light!', 3500); players.forEach((_, i) => rumble(i, 700)); beep(120, 480, .7, 'sawtooth', .2); },
    safe: () => { toast('He lost you. Act natural.', 3000); beep(500, 800, .3); },
    key: () => beep(700 + Math.random() * 200, 500, .06, 'square', .07), typo: () => { toast('Typo! Wrong hand'); beep(200, 120, .2, 'sawtooth'); }, slam: () => { toast('SLAM! Keep that lid up'); beep(110, 50, .3, 'square', .2); },
    task: () => { toast(`${e.name}: done!`); beep(600, 1000, .25); },
    silence: () => toast('An awkward silence…'),
    won: () => [0, 1, 2, 3].forEach(i => setTimeout(() => beep(400 + i * 130, 400 + i * 130, .2), i * 130)),
    caught: () => {
      caughtAt = performance.now(); setTimeout(ui, FINALE + 20); beep(200, 900, .5, 'sawtooth', .1);
      setTimeout(() => { toast('YEOWCH! Right in the butt!', 2500); beep(1200, 180, .5, 'square', .14); beep(90, 50, .3, 'sine', .3); players.forEach((_, i) => rumble(i, 400)); }, 600);
    },
  })[e.type]?.();
}

// ---- Page furniture ----
function roleButton(r, card) {
  const b = document.createElement('button'), o = room.roles[r], [name, what, keys] = INFO[r];
  b.className = mine(r) ? 'me' : o ? '' : 'empty'; b.disabled = !!o && !mine(r);
  const who = mine(r) ? 'You' : o ? o.name : 'Empty';
  if (card) {
    b.className = mine(r) ? 'me' : '';
    for (const [tag, text] of [['b', name], ['span', what], ['span', keys], ['em', who]]) { const n = document.createElement(tag); n.textContent = text; b.append(n); }
  } else b.textContent = `${name}: ${who}`;
  b.onclick = () => { send({ type: 'claim', role: r }); b.blur(); };
  return b;
}
function ui() {
  const phase = cur?.phase ?? 'lobby', playing = phase === 'play', s = cur?.s;
  $('#lobby').hidden = playing || (phase === 'caught' && performance.now() - caughtAt < FINALE); $('#roles').replaceChildren(...ROLES.map(r => roleButton(r))); $('#cards').replaceChildren(...ROLES.map(r => roleButton(r, true)));
  $('#roles').style.visibility = playing && !oneScreen() ? '' : 'hidden'; $('#view').hidden = oneScreen() || !playing || inOffice() || inDance();
  const taken = ROLES.some(r => room.roles[r] && !mine(r));
  $('#one').disabled = taken || !players.length; $('#one').textContent = phase === 'lobby' ? 'Start (or press Start on a controller)' : 'Go again (or press Start)';
  $('#pads').replaceChildren(...[0, 1, 2, 3].map(i => {
    const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('span'); d.className = players[i] ? 'in' : '';
    const jobs = bundles(oneScreen() || !myRoles().length ? ROLES : myRoles(), players.length)[order[i]] ?? [];
    b.textContent = 'P' + (i + 1); t.textContent = !players[i] ? 'Press any button to join' : jobs.length ? jobs.map(r => `${INFO[r][0]}: ${howTo(r, jobs)}`).join('. ') : 'No job yet'; d.append(b, t); return d;
  }));
  $('#ask').classList.toggle('top', oneScreen() && inOffice()); $('#ask').classList.toggle('side', oneScreen() && !inOffice());
  $('#view').textContent = room.peep ? 'View: peepholes' : 'View: everyone sees all';
  for (const b of document.querySelectorAll('#levels button')) { b.className = b.dataset.level === cur?.level ? 'on' : ''; }
  $('#lobby h1').textContent = { won: inDance() ? 'Best dancer at the party. Nobody suspects a thing.' : inOffice() ? 'A full day’s work. Nobody suspects a thing.' : 'Roof done. Nobody suspects a thing.', caught: 'He caught you. You are four kids in a suit.' }[phase] ?? 'Untitled Suit Game';
  $('#line').textContent = phase === 'lobby'
    ? inDance() ? 'You are four kids in one suit at the office disco. Copy the neon man before his bulbs run out: arms point like his, the head leans like his, and the legs stand on the bright tile. Miss too many and Thaddeus comes for you.' : inOffice() ? 'You are four kids in one suit, and it is your first day at the office. Six jobs are on the checklist, in any order. Both arms have to squeeze a thing to lift it, and everyone only sees what the head looks at.' : 'You are four kids in one suit, and somehow you got hired to fix Thaddeus’s roof. Lay and nail three shingles while he watches from the garden. Talk to each other.'
    : inDance() ? `${s.done} of ${s.need} moves danced, ${s.perfect} of them perfect.`
    : `${Math.floor(s.time / 60)}m ${Math.floor(s.time % 60)}s on the job, ${s.falls} ${inOffice() ? (s.falls === 1 ? 'drop' : 'drops') : s.falls === 1 ? 'fall' : 'falls'}, ${tally(s)} of ${total(s)} ${inOffice() ? 'jobs done' : 'shingles nailed'}.`;
  const ready = ROLES.every(r => room.roles[r]);
  $('#start').disabled = !ready; $('#start').textContent = !ready ? 'Online: fill all four jobs' : phase === 'lobby' ? 'Start online' : 'Go again';
  $('#all').disabled = ready;
  $('#who').textContent = `Room ${code}. Here now: ${room.players.map(p => p.name + (p.id === myId ? ' (you)' : '')).join(', ')}. Playing online with fewer than four? One person can take several jobs.`;
}
const tally = s => 'perfect' in s ? s.done : (s.items ? [...s.items.filter(o => o.at === 'done'), ...s.tasks.filter(t => t.done)] : s.slots.filter(o => o.s === 2)).length;
const total = s => ('perfect' in s ? s.need : s.items ? s.items.length + s.tasks.length : 3);
// The checklist in the corner. Anyone's top button shows or hides it.
let listOpen = true, listKey = '';
function checklist() {
  const { s, phase } = cur, el = $('#list'); el.hidden = !listOpen || phase !== 'play'; if (el.hidden) return;
  const rows = inDance() ? ROUNDS.map((r, i) => { const n = Math.max(0, Math.min(PER_ROUND, s.done - i * PER_ROUND)); return [r.name, n === PER_ROUND, s.done >= i * PER_ROUND && n < PER_ROUND, `${n}/${PER_ROUND}`]; }) : s.items
    ? [...s.items.map((o, i) => [ITEMS[i].name + ' to ' + ITEMS[i].to.replace(/^[PM]/, m => 'the ' + m.toLowerCase()), o.at === 'done', o.at === 'held', '']), ...s.tasks.map((t, i) => [STATIONS[i].name, t.done, s.at === t.id, t.n && !t.done ? Math.floor(t.n / STATIONS[i].need * 100) + '%' : ''])]
    : s.slots.map((o, i) => [`Shingle ${i + 1}: ${o.s === 1 ? 'nail it, quick!' : 'lay it, then nail it'}`, o.s === 2, o.s === 1, '']);
  const key = JSON.stringify(rows); if (key === listKey) return; listKey = key;
  const make = (tag, text, cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; return n; };
  el.replaceChildren(make('b', inDance() ? 'Tonight’s set' : 'To do today'), ...rows.map(([text, ok, now, extra]) => { const d = make('div', '', ok ? 'ok' : now ? 'now' : ''); d.append(make('span', ok ? '✓' : ''), make('span', text)); if (extra) d.append(make('em', extra)); return d; }), make('small', 'Top button hides this list'));
}
function hud() {
  checklist();
  const { s, q, phase } = cur, bar = $('#sus i'), jump = s.sus - (prev?.s.sus ?? 0);
  if (jump > 2) { const b = $('#sus .bar'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  if (jump > 4 && !s.rage && phase === 'play') { const lines = s.sus > 55 ? ANGRY : WARY; said = { text: lines[Math.floor(Math.random() * lines.length)], until: performance.now() + 2400 }; }
  bar.style.width = s.sus + '%'; bar.style.background = s.sus > 70 ? 'var(--red)' : s.sus > 40 ? 'var(--hi)' : 'var(--lime)';
  $('#jobs').textContent = `${tally(s)}/${total(s)} ${inOffice() ? 'done' : inDance() ? 'moves' : 'nailed'}`;
  const ask = $('#ask'), show = !!q && mine('head') && phase === 'play'; ask.hidden = !show;
  if (show) {
    if (ask.dataset.q !== q.text) {
      ask.dataset.q = q.text; ask.querySelector('p').textContent = q.text; ask.querySelector('small').textContent = `P${ownerOf('head') + 1}, answer with the D-pad`;
      ask.querySelector('.opts').replaceChildren(...q.opts.map((t, i) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = ['◀ Left', '▲ Up', '▶ Right'][i]; d.append(b, t); return d; }));
    }
    ask.querySelector('.time i').style.width = q.t / q.of * 100 + '%';
  } else ask.dataset.q = '';
}
$('#name').value = localStorage.getItem('suit-name') || '';
$('#name').oninput = e => { localStorage.setItem('suit-name', e.target.value); send({ type: 'name', name: e.target.value }); };
for (const b of document.querySelectorAll('#levels button')) b.onclick = () => { send({ type: 'level', level: b.dataset.level }); b.blur(); };
$('#all').onclick = () => send({ type: 'claimAll' });
$('#one').onclick = e => { e.currentTarget.blur(); begin(); };
$('#start').onclick = () => send({ type: 'start' });
$('#view').onclick = e => { send({ type: 'peep' }); e.currentTarget.blur(); };
$('#copy').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Copied'; } catch { prompt('Copy this link:', location.href); }
  setTimeout(() => { b.textContent = 'Copy invite link'; }, 1500);
};

// ---- Controls: gamepads only ----
// A pad joins when somebody presses a button on it, so idle ones never hold a job.
// Buttons are named by position, because Xbox, PlayStation and Switch print different letters.
const BOTTOM = 0, TOP = 3, UP = 12, LEFT = 14, RIGHT = 15, LB = 4, RB = 5, LT = 6, RT = 7, START = 9;
const players = []; // { index, was, n } in the order they joined
const reach = { left: { x: -35, h: -80 }, right: { x: 35, h: -80 } };
let sent = {}, order = [], joinedKey = '';

// Share my jobs out between however many pads there are.
function bundles(jobs, n) {
  if (!n || !jobs.length) return [];
  if (jobs.length === 4 && n === 3) return [['legs'], ['head'], ['left', 'right']];
  if (jobs.length === 4 && n === 2) return [['legs', 'right'], ['head', 'left']];
  const out = Array.from({ length: n }, () => []); ['legs', 'head', 'left', 'right'].filter(r => jobs.includes(r)).forEach((r, i) => out[i % n].push(r));
  return out;
}
const jobsOf = i => bundles(myRoles(), players.length)[order[i]] ?? [];
const ownerOf = role => players.findIndex((_, i) => jobsOf(i).includes(role));
const leftStick = jobs => ['legs', 'head'].find(r => jobs.includes(r)) ?? 'arms';
function howTo(role, jobs) {
  if (inDance()) {
    if (role === 'legs') return 'left stick to walk';
    if (role === 'head') return (leftStick(jobs) === 'head' ? 'left stick' : 'triggers') + ' to lean';
    if (jobs.includes('left') && jobs.includes('right')) return leftStick(jobs) === 'arms' ? `${role} stick to point` : 'right stick, hold a bumper for one arm';
    return (leftStick(jobs) === 'arms' ? 'stick' : 'right stick') + ' to point';
  }
  if (inOffice()) {
    if (role === 'legs') return 'left stick to walk and strafe';
    if (role === 'head') return (leftStick(jobs) === 'head' ? 'left stick' : 'triggers and d-pad') + ' to look and turn';
    if (jobs.includes('left') && jobs.includes('right')) return leftStick(jobs) === 'arms' ? `${role} stick` : 'right stick, hold a bumper for one arm';
    return (leftStick(jobs) === 'arms' ? 'stick' : 'right stick') + ' to swing';
  }
  if (role === 'legs') return 'left stick';
  if (role === 'head') return (leftStick(jobs) === 'head' ? 'left stick' : 'triggers') + ' to lean';
  return (leftStick(jobs) === 'arms' ? 'stick' : 'right stick') + ', bottom button';
}
function rumble(i, ms = 200) { navigator.getGamepads()[players[i]?.index]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: .6, weakMagnitude: .6 })?.catch(() => {}); }
const jobNames = i => jobsOf(i).map(r => INFO[r][0].toLowerCase()).join(' + ');
const act = role => input(role, { act: true });
function answer(i) { if (cur.q) input('head', { answer: i }); }
function steer(role, dx, dh, dt) {
  const r = reach[role]; r.x += dx * 300 * dt; r.h += dh * 300 * dt;
  const d = Math.hypot(r.x, r.h); if (d > BODY.reach) { r.x *= BODY.reach / d; r.h *= BODY.reach / d; }
  input(role, { aim: { x: Math.round(r.x), h: Math.round(r.h) } });
}
function begin() { if (!players.length) return; if (myRoles().length === 0 || oneScreen()) send({ type: 'claimAll' }); send({ type: 'start' }); }
function officePad(p, down, jobs, out) {
  const soft = v => (Math.abs(v || 0) > .18 ? Math.round(v * 20) / 20 : 0), [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => soft(p.axes[i]));
  const dx = (down[15] ? 1 : 0) - (down[14] ? 1 : 0), dy = (down[12] ? 1 : 0) - (down[13] ? 1 : 0), main = leftStick(jobs), both = jobs.includes('left') && jobs.includes('right');
  if (jobs.includes('legs')) { out.legs.strafe = lx || (jobs.includes('head') ? 0 : dx); out.legs.go = -ly || (jobs.includes('head') ? 0 : dy); }
  if (jobs.includes('head')) {
    out.head.yaw = (main === 'head' ? lx : 0) || dx || (down[RT] ? 1 : 0) - (down[LT] ? 1 : 0); out.head.pitch = (main === 'head' ? -ly : 0) || dy;
  }
  if (both && main === 'arms') { out.left = { swing: lx, lift: -ly }; out.right = { swing: rx, lift: -ry }; }
  else if (both && down[LB] !== down[RB]) out[down[LB] ? 'left' : 'right'] = { swing: rx, lift: -ry }; // hold a bumper to move just that arm
  else if (both) { out.left = { swing: -rx, lift: -ry }; out.right = { swing: rx, lift: -ry }; } // one stick: left squeezes, right opens
  else for (const r of ['left', 'right']) if (jobs.includes(r)) out[r] = { swing: rx || (main === 'arms' ? lx : 0), lift: -ry || (main === 'arms' ? -ly : 0) };
}
const pose = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }; // for one pad working both arms: they stay where you leave them
function dancePad(p, down, jobs, out) {
  const soft = v => (Math.abs(v || 0) > .2 ? Math.round(v * 20) / 20 : 0), [lx, ly, rx, ry] = [0, 1, 2, 3].map(i => soft(p.axes[i])), main = leftStick(jobs), both = jobs.includes('left') && jobs.includes('right');
  if (jobs.includes('legs')) out.legs = { x: lx, z: ly };
  if (jobs.includes('head')) out.head = { lean: (main === 'head' ? Math.sign(lx) * (Math.abs(lx) > .4) : 0) || (down[RT] ? 1 : 0) - (down[LT] ? 1 : 0) };
  if (both && main === 'arms') { out.left = { x: lx, y: -ly }; out.right = { x: rx, y: -ry }; }
  else if (both) {
    if (Math.hypot(rx, ry) > .35) { if (down[LB] || !down[RB]) pose.left = { x: down[LB] ? rx : -Math.abs(rx), y: -ry }; if (down[RB] || !down[LB]) pose.right = { x: down[RB] ? rx : Math.abs(rx), y: -ry }; }
    out.left = { ...pose.left }; out.right = { ...pose.right };
  } else for (const r of ['left', 'right']) if (jobs.includes(r)) { const useRight = main !== 'arms' || Math.hypot(rx, ry) > .35; out[r] = { x: useRight ? rx : lx, y: useRight ? -ry : -ly }; }
}
function controls(dt) {
  const seen = [...navigator.getGamepads()].filter(p => p && p.connected !== false);
  for (let i = players.length - 1; i >= 0; i--) if (!seen.some(p => p.index === players[i].index)) { players.splice(i, 1); toast('A controller disconnected'); }
  const fresh = new Set();
  for (const p of seen) if (players.length < 4 && !players.some(q => q.index === p.index) && p.buttons.some(b => b.pressed)) { players.push({ index: p.index, was: p.buttons.map(b => b.pressed) }); fresh.add(p.index); }
  if (order.length !== players.length) order = players.map((_, i) => i);
  const key = players.map(p => p.index) + '|' + myRoles() + cur.level;
  if (key !== joinedKey) { joinedKey = key; ui(); players.forEach((p, i) => { if (fresh.has(p.index)) rumble(i); }); }

  const moves = { legs: { x: 0, z: 0 }, head: { lean: 0 }, left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
  const office = { legs: { go: 0, strafe: 0 }, head: { yaw: 0, pitch: 0 }, left: { swing: 0, lift: 0 }, right: { swing: 0, lift: 0 } };
  let lean = 0, walk = 0, climb = 0; const playing = cur.phase === 'play';
  players.forEach((me, i) => {
    const p = seen.find(q => q.index === me.index), now = p.buttons.map(b => b.pressed || b.value > .5), was = me.was, hit = b => now[b] && !was[b];
    let down = now; me.was = now;
    if (hit(TOP) && playing) { listOpen = !listOpen; listKey = ''; checklist(); }
    if (hit(START) && !playing && !fresh.has(me.index)) return begin();
    const turn = (hit(RB) ? 1 : 0) - (hit(LB) ? 1 : 0);
    if (turn && players.length > 1) { // swap with whoever has the next job
      const to = (order[i] + turn + order.length) % order.length, j = order.indexOf(to); order[j] = order[i]; order[i] = to;
      toast(`P${i + 1} is now ${jobNames(i)}. P${j + 1} is now ${jobNames(j)}.`, 3000); rumble(i); rumble(j); ui();
    }
    if (!playing) { const go = (hit(15) ? 1 : 0) - (hit(14) ? 1 : 0), to = LEVELS[LEVELS.indexOf(cur.level) + go]; if (go && to) send({ type: 'level', level: to }); return; }
    // While Thaddeus waits for an answer, the head's D-pad picks one and does nothing else.
    if (jobsOf(i).includes('head') && (cur.q || me.lock)) {
      [LEFT, UP, RIGHT].forEach((b, k) => { if (cur.q && hit(b)) { answer(k); me.lock = true; } });
      if (![12, 13, 14, 15].some(b => down[b])) me.lock = false;
      down = down.map((d, b) => (b >= 12 && b <= 15 ? false : d));
    }
    if (inOffice()) return officePad(p, down, jobsOf(i), office);
    if (inDance()) return dancePad(p, down, jobsOf(i), moves);
    const jobs = jobsOf(i), dead = v => (Math.abs(v || 0) > .25 ? v : 0);
    const lx = dead(p.axes[0]) || (down[15] ? 1 : 0) - (down[14] ? 1 : 0), ly = -dead(p.axes[1]) || (down[12] ? 1 : 0) - (down[13] ? 1 : 0);
    const rx = dead(p.axes[2]), ry = -dead(p.axes[3]), main = leftStick(jobs), arms = jobs.filter(r => r === 'left' || r === 'right');
    if (main === 'legs') { walk += Math.abs(lx) > Math.abs(ly) * .6 ? Math.sign(lx) : 0; climb += Math.abs(ly) > .5 ? Math.sign(ly) : 0; }
    if (jobs.includes('head')) {
      lean += (main === 'head' ? Math.sign(lx) : 0) + (down[RT] ? 1 : 0) - (down[LT] ? 1 : 0);
    }
    if (arms.length) {
      const x = rx || (main === 'arms' ? lx : 0), h = ry || (main === 'arms' ? ly : 0);
      if (x || h) arms.forEach(r => steer(r, x, h, dt));
      // With both arms on one pad, the button does whichever makes sense.
      if (hit(BOTTOM)) act(arms.length === 1 ? arms[0] : !cur.s.holding && cur.s.slots.some(o => o.s === 1) ? 'right' : 'left');
    }
  });
  if (inOffice() || inDance()) {
    const all = inDance() ? moves : office;
    if (playing) for (const r of myRoles()) { const key = JSON.stringify(all[r]); if (sent[r] !== key) { sent[r] = key; input(r, all[r]); } }
    return;
  }
  lean = Math.sign(lean); walk = Math.sign(walk); climb = Math.sign(climb);
  if (mine('head') && lean !== sent.lean) input('head', { lean: sent.lean = lean });
  if (mine('legs') && (walk !== sent.walk || climb !== sent.climb)) input('legs', { walk: sent.walk = walk, climb: sent.climb = climb });
}
const gl = $('#gl');

// ---- Views ----
const world = makeWorld(gl), office3d = makeOffice(world.renderer), dance3d = makeDance(world.renderer), mask = $('#mask'), g = mask.getContext('2d');
let views = [], look, dpr = 1, fabric;
function resize() {
  world.resize(); dpr = Math.min(devicePixelRatio, 2); mask.width = innerWidth * dpr; mask.height = innerHeight * dpr;
  const t = document.createElement('canvas'); t.width = 22; t.height = 8; const c = t.getContext('2d'); c.fillStyle = '#1d2740'; c.fillRect(0, 0, 22, 8); c.fillStyle = '#34426a'; c.fillRect(0, 0, 1.5, 6);
  fabric = g.createPattern(t, 'repeat');
}
addEventListener('resize', resize); resize();

const mix = (a, b, k) => a + (b - a) * k;
const mixAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
function blendOffice() {
  const b = cur.s, a = prev?.s; if (!a?.items || prev.phase !== cur.phase) return b;
  const k = Math.min(1, (performance.now() - curAt) / 33), h = n => ({ a: mix(a.hands[n].a, b.hands[n].a, k), y: mix(a.hands[n].y, b.hands[n].y, k) });
  return { ...b, x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), yaw: mix(a.yaw, b.yaw, k), look: { pitch: mix(a.look.pitch, b.look.pitch, k) }, hands: { left: h('left'), right: h('right') },
    items: b.items.map((o, i) => (o.at === a.items[i].at ? { ...o, x: mix(a.items[i].x, o.x, k), y: mix(a.items[i].y, o.y, k), z: mix(a.items[i].z, o.z, k), yaw: mixAngle(a.items[i].yaw, o.yaw, k) } : o)),
    watcher: { ...b.watcher, x: mix(a.watcher.x, b.watcher.x, k), z: mix(a.watcher.z, b.watcher.z, k), yaw: mixAngle(a.watcher.yaw, b.watcher.yaw, k) } };
}
function blendDance() {
  const b = cur.s, a = prev?.s; if (!a?.hands || !('perfect' in a) || prev.phase !== cur.phase) return b;
  const k = Math.min(1, (performance.now() - curAt) / 33), h = n => ({ x: mix(a.hands[n].x, b.hands[n].x, k), y: mix(a.hands[n].y, b.hands[n].y, k) });
  return { ...b, x: mix(a.x, b.x, k), z: mix(a.z, b.z, k), lean: mix(a.lean, b.lean, k), beat: mix(a.beat, b.beat, k), hands: { left: h('left'), right: h('right') }, watcher: { ...b.watcher, x: mix(a.watcher.x, b.watcher.x, k), z: mix(a.watcher.z, b.watcher.z, k), yaw: mixAngle(a.watcher.yaw, b.watcher.yaw, k) } };
}
// The moves live in the room itself (sign, bulbs, tiles), so only names go on top.
function paintDance(s, rect) {
  const { x, y, w, h } = rect, at = p => dance3d.toScreen(rect, p); if (cur.phase !== 'play') return;
  if (s.rage) alarm(rect);
  const him = at({ x: s.watcher.x, y: s.watcher.y + 2, z: s.watcher.z }), talk = performance.now() < said.until ? said.text : mood(s.sus), hx = Math.max(x + 80, Math.min(x + w - 80, him.x));
  label(s.rage ? 'THADDEUS!!' : s.watcher.watching ? 'Thaddeus is WATCHING' : 'Thaddeus', hx, him.y, s.rage ? 20 : 13, s.rage || s.watcher.watching ? '#d93a2b' : '#f4efe2', s.rage || s.watcher.watching ? '#fff' : '#1d2740'); if (talk && !s.rage) label(talk, hx, him.y - 30, 20, '#ffd84a');
  if (s.rage) { const p = at({ x: s.rage.spot.x, y: 3.2, z: s.rage.spot.z }); label('HIDE HERE', Math.max(x + 80, Math.min(x + w - 80, p.x)), p.y, 20, '#c9e265'); }
  for (const r of ROLES) { const i = ownerOf(r); if (i < 0) continue; const p = at(r === 'head' ? { x: s.x + s.lean * .4, y: 2.25, z: s.z } : r === 'legs' ? { x: s.x, y: -.18, z: s.z + .2 } : dance3d.handAt(r)); label('P' + (i + 1), p.x, p.y - (r === 'left' || r === 'right' ? 24 : 0), 15, TINT[r]); }
  const roles = oneScreen() ? ROLES : myRoles(), small = w < 1300 && roles.length > 2, gap = w / (small ? 2 : roles.length || 1); roles.forEach((r, i) => label(jobLabel(r), x + gap * ((small ? i % 2 : i) + .5), y + h - (small && i < 2 ? 50 : 20), 14, TINT[r]));
}
// First person: one view for everybody, wherever the head happens to be looking.
function paintOffice(s, rect) {
  const { x, y, w, h } = rect, at = p => office3d.toScreen(rect, p);
  if (cur.phase !== 'play') return;
  s.items.forEach((o, i) => {
    const d = ITEMS[i]; if (o.at === 'done') return;
    const held = o.at === 'held', p = at(held ? { ...d.goal, y: office3d.goalY(i) + .35 } : { x: o.x, y: o.y + .3, z: o.z }), text = held ? 'Put the ' + d.name.toLowerCase() + ' here' : d.name;
    if (p.seen) label(text, p.x, p.y, 16, d.color);
    else if (held) { const right = p.side > 0; label(right ? d.to + ' ▶' : '◀ ' + d.to, right ? x + w - 110 : x + 110, y + h * .45, 17, d.color); }
  });
  for (const t of STATIONS) { const j = s.tasks.find(k => k.id === t.id); if (j.done || s.at === t.id || s.rage) continue; const p = at({ x: t.x + Math.sin(t.face) * .7, y: 1.75, z: t.z - Math.cos(t.face) * .7 }); if (p.seen) label(t.name, p.x, p.y, 16, '#c9e265'); }
  if (s.at) {
    const t = STATIONS.find(k => k.id === s.at), j = s.tasks.find(k => k.id === s.at), bx = x + w / 2, by = y + 92; label(t.name + ': ' + t.how, bx, by, 17, '#c9e265');
    g.fillStyle = '#0f1628'; g.fillRect(bx - 160, by + 18, 320, 14); g.fillStyle = '#c9e265'; g.fillRect(bx - 158, by + 20, 316 * Math.min(1, j.n / t.need), 10);
    for (const m of s.marks) {
      const p = at({ x: s.x + Math.sin(s.yaw + m.a) * REACH, y: m.y, z: s.z - Math.cos(s.yaw + m.a) * REACH }), who = ownerOf(m.side); if (!p.front) continue;
      g.lineWidth = 7; g.strokeStyle = '#1d2740'; g.beginPath(); g.arc(p.x, p.y, 34, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = TINT[m.side]; g.stroke(); if (m.on) { g.globalAlpha = .45; g.fillStyle = TINT[m.side]; g.fill(); g.globalAlpha = 1; }
      label((who < 0 ? INFO[m.side][0] : 'P' + (who + 1)) + (m.text ? ': ' + m.text : ''), p.x, p.y + 56, 17, TINT[m.side]);
    }
  }
  const him = at({ x: s.watcher.x, y: s.watcher.y + 1.95, z: s.watcher.z }); if (him.seen) label(s.rage ? 'THADDEUS!!' : 'Thaddeus', him.x, him.y, s.rage ? 22 : 14, s.rage ? '#d93a2b' : undefined, s.rage ? '#fff' : undefined);
  if (!s.rage) {
    const talk = performance.now() < said.until ? said.text : '';
    if (him.seen && (talk || mood(s.sus))) label(talk || mood(s.sus), him.x, him.y - 34, talk ? 20 : 30, '#ffd84a');
    else if (talk) label(him.side > 0 ? `Thaddeus: “${talk}” ▶` : `◀ Thaddeus: “${talk}”`, him.side > 0 ? x + w - 190 : x + 190, y + h * .62, 17, '#ffd84a');
  }
  if (s.rage) {
    const p = at({ x: s.rage.spot.x, y: 1.5, z: s.rage.spot.z }); alarm(rect);
    if (p.seen) label('HIDE HERE', p.x, p.y, 22, '#c9e265'); else label(p.side > 0 ? 'HIDE ▶' : '◀ HIDE', p.side > 0 ? x + w - 90 : x + 90, y + h * .35, 24, '#c9e265');
    if (!him.seen && !at({ x: s.watcher.x, y: s.watcher.y + 1.4, z: s.watcher.z }).seen) label(him.side > 0 ? 'HIM ▶' : '◀ HIM', him.side > 0 ? x + w - 80 : x + 80, y + h * .55, 20, '#d93a2b', '#fff');
  }
  for (const side of ['left', 'right']) { const p = at(officeHand(s, side)), who = ownerOf(side); if (p.seen) label(who < 0 ? INFO[side][0] : 'P' + (who + 1), p.x, p.y - 34, 16, TINT[side]); }
  const cx = x + w / 2;
  const roles = oneScreen() ? ROLES : myRoles(), small = w < 1300 && roles.length > 2, gap = w / (small ? 2 : roles.length || 1);
  roles.forEach((r, i) => label(jobLabel(r), x + gap * ((small ? i % 2 : i) + .5), y + h - (small && i < 2 ? 50 : 20), 14, TINT[r]));
  if (!roles.length) label('Watching. Click an orange job above to jump in.', cx, y + h - 20, 15);
}
function blend() {
  const b = cur.s, a = prev?.s; if (!a?.slots || a.mode !== b.mode || prev.phase !== cur.phase) return cur;
  const k = Math.min(1, (performance.now() - curAt) / 33), hand = n => ({ x: mix(a.hands[n].x, b.hands[n].x, k), h: mix(a.hands[n].h, b.hands[n].h, k) });
  return { ...cur, s: { ...b, x: mix(a.x, b.x, k), h: mix(a.h, b.h, k), th: mix(a.th, b.th, k), hands: { left: hand('left'), right: hand('right') }, watcher: { ...b.watcher, x: mix(a.watcher.x, b.watcher.x, k), h: mix(a.watcher.h, b.watcher.h, k) } } };
}
function layout(s) {
  const roles = cur.phase === 'play' ? myRoles() : [], top = 56, w = innerWidth, h = innerHeight - top;
  if (!roles.length) return [{ role: null, rect: { x: 0, y: top, w, h }, x: cur.phase === 'play' ? s.x : 700, h: 190, w: cur.phase === 'play' ? 900 : 1500, hh: 460 }];
  if (roles.length === 4) return [{ role: 'all', rect: { x: 0, y: top, w, h }, x: s.x + 60, h: s.h + 120, w: 960, hh: 500 }];
  const cols = roles.length === 1 ? 1 : 2, rows = Math.ceil(roles.length / cols), upright = bodyPt(s, BODY.shoulder);
  return roles.map((role, i) => {
    const wide = roles.length === 3 && i === 0, row = roles.length === 3 ? (i ? 1 : 0) : Math.floor(i / cols), col = roles.length === 3 ? (i ? i - 1 : 0) : i % cols;
    const rect = { x: col * w / cols, y: top + row * h / rows, w: wide ? w : w / cols, h: h / rows };
    if (!room.peep) return { role, rect, x: s.x, h: s.h + 110, w: 640, hh: 400 };
    if (role === 'head') return { role, rect, x: s.x, h: s.h + 120, w: 1120, hh: 460 };
    if (role === 'legs') return { role, rect, x: s.x, h: s.h + 28, w: 330, hh: 130 };
    return { role, rect, x: upright.x, h: upright.h, w: 320, hh: 320 };
  });
}
function label(text, x, y, size = 15, bg = '#f4efe2', fg = '#1d2740') {
  g.font = `700 ${size}px "Trebuchet MS",sans-serif`; const w = g.measureText(text).width + 16;
  g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - size, w, size * 1.7, 6); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y - size * .12);
}
const TINT = { head: '#ffd84a', left: '#8fd0ff', right: '#ff9a50', legs: '#c9e265' };
function jobLabel(r) { const i = ownerOf(r); return i < 0 ? `${INFO[r][0]}: press a button to join` : `P${i + 1} ${INFO[r][0]}: ${howTo(r, jobsOf(i))}`; }
// Player numbers pinned to the body part each person is driving.
function tags(v, s) {
  if (s.mode === 'down') return;
  const spots = { head: bodyPt(s, 222), legs: { x: s.x, h: s.h - 16 }, left: handPt(s, 'left'), right: handPt(s, 'right') };
  for (const r of ROLES) { const i = ownerOf(r); if (i < 0) continue; const p = spots[r], at = world.toScreen(v, p.x, p.h, 34), side = r === 'left' ? -36 : r === 'right' ? 36 : 0; label('P' + (i + 1), at.x + side, at.y, 18, TINT[r]); }
}
// Red pulsing edges while he is after you.
function alarm({ x, y, w, h }) {
  const e = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * .45, x + w / 2, y + h / 2, Math.hypot(w, h) * .55);
  e.addColorStop(0, 'rgba(217,58,43,0)'); e.addColorStop(1, `rgba(217,58,43,${.45 + Math.sin(performance.now() / 130) * .15})`); g.fillStyle = e; g.fillRect(x, y, w, h);
}
function sharedLabels(v, s) {
  const { x, y, w, h } = v.rect;
  if (s.mode !== 'down') for (const side of ['left', 'right']) {
    const p = handPt(s, side), at = world.toScreen(v, p.x, p.h, 34); g.strokeStyle = TINT[side]; g.lineWidth = 4;
    g.beginPath(); g.arc(at.x, at.y, 20, 0, 7); g.stroke();
  }
  tags(v, s);
  const small = w < 1300, gap = w / (small ? 2 : 4);
  ROLES.forEach((r, i) => label(jobLabel(r), x + gap * ((small ? i % 2 : i) + .5), y + h - (small && i < 2 ? 58 : 24), 14, TINT[r]));
}
function paint(v, s) {
  const { x, y, w, h } = v.rect, cx = x + w / 2, cy = y + h / 2, k = world.scaleOf(v);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const hole = new Path2D();
  if (v.role && v.role !== 'all' && room.peep) {
    if (v.role === 'head') {
      // Your own chin and coat are in the way of everything directly below you.
      const at = (up, side) => { const p = bodyPt(s, up); return world.toScreen(v, p.x + side * Math.cos(s.th), p.h - side * Math.sin(s.th), 30); };
      if (s.mode !== 'down') {
        g.beginPath(); [at(158, -26), at(158, 26), at(100, 78), at(-14, 88), at(-14, -88), at(100, -78)].forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
        g.closePath(); g.fillStyle = fabric; g.fill(); g.strokeStyle = '#8391b8'; g.lineWidth = 2; g.setLineDash([7, 6]); g.stroke(); g.setLineDash([]);
      }
      hole.roundRect(x + 14, y + 14, w - 28, h - 28, 60);
    } else if (v.role === 'legs') hole.roundRect(cx - 150 * k, cy - 48 * k, 300 * k, 96 * k, 14 * k);
    else hole.ellipse(cx, cy, 148 * k, 148 * k, 0, 0, 7);
    const cloth = new Path2D(); cloth.rect(x, y, w, h); cloth.addPath(hole);
    g.fillStyle = fabric; g.fill(cloth, 'evenodd');
    g.strokeStyle = '#8391b8'; g.lineWidth = 3; g.setLineDash([10, 8]); g.stroke(hole); g.setLineDash([]);
  }
  if (v.role !== 'legs' && v.role !== 'left' && v.role !== 'right' || !room.peep) {
    const p = world.toScreen(v, s.watcher.x, s.watcher.h + 178, 90), px = Math.max(x + 90, Math.min(x + w - 90, p.x)), off = px !== p.x;
    if (s.rage && cur.phase === 'play') {
      alarm(v.rect); const t = world.toScreen(v, s.rage.spot.x, s.rage.spot.h + 230), tx = Math.max(x + 70, Math.min(x + w - 70, t.x));
      label((t.x < tx ? '◀ ' : '') + 'HIDE HERE' + (t.x > tx ? ' ▶' : ''), tx, Math.max(y + 110, Math.min(y + h - 130, t.y)), 20, '#c9e265');
    }
    if (cur.phase === 'play' && !s.rage && !off && mood(s.sus)) label(performance.now() < said.until ? said.text : mood(s.sus), px, Math.max(y + 40, p.y) - 34, 28, '#ffd84a');
    if (cur.phase === 'play') label((off && p.x < px ? '◀ ' : '') + (s.rage ? 'THADDEUS IS COMING' : s.watcher.watching ? 'Thaddeus is WATCHING' : 'Thaddeus, looking away') + (off && p.x > px ? ' ▶' : ''), px, Math.min(y + h - (v.role === 'all' ? 100 : 40), Math.max(y + 40, p.y)), 14, s.watcher.watching ? '#d93a2b' : '#f4efe2', s.watcher.watching ? '#fff' : '#1d2740');
  }
  if (v.role === 'all') sharedLabels(v, s);
  else if (v.role) {
    label(jobLabel(v.role), cx, y + 30, 14);
    if (v.role === 'legs' && s.mode === 'ladder') label('On the ladder', cx, y + h - 24, 14, '#c9e265');
  } else if (cur.phase === 'play') label('Watching. Click an orange job above to jump in.', cx, y + h - 30, 15);
  g.restore();
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!cur || refused) return;
  if (inOffice()) {
    const s = blendOffice(), rect = { x: 0, y: 56, w: innerWidth, h: innerHeight - 56 }; controls(dt);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); office3d.render(s, rect, dt, now / 1000, finale()); if (finale() === undefined) paintOffice(s, rect); return;
  }
  if (inDance()) {
    const s = blendDance(), rect = { x: 0, y: 56, w: innerWidth, h: innerHeight - 56 }; controls(dt);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); dance3d.render(s, rect, dt, now / 1000, finale()); if (finale() === undefined) paintDance(s, rect); return;
  }
  look = blend(); look.finale = finale(); const s = look.s; world.update(look, dt, now / 1000);
  views = layout(s); controls(dt);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  for (const v of views) { world.render(v); paint(v, s); }
  g.strokeStyle = '#0f1628'; g.lineWidth = 4; if (views.length > 1) for (const v of views) g.strokeRect(v.rect.x, v.rect.y, v.rect.w, v.rect.h);
  // Small shared view: how the whole man looks from outside, and nothing else.
  if (room.peep && cur.phase === 'play' && views[0].role && views[0].role !== 'all') {
    const d = Math.min(170, innerWidth * .2), rect = { x: innerWidth - d - 14, y: innerHeight - d - 14, w: d, h: d };
    world.render({ rect, x: s.x, h: s.h + 95, w: 270, hh: 270, onlyMan: true });
    g.clearRect(rect.x, rect.y, d, d); g.strokeStyle = '#f4efe2'; g.lineWidth = 4; g.strokeRect(rect.x, rect.y, d, d);
  }
}
ui(); $('details').hidden = !online; if (online) connect(); else playHere(); requestAnimationFrame(frame);
