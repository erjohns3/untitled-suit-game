// The office, seen through the suit's own eyes.
import * as THREE from 'three';
import { add, box, ball, tube, C, moods, POKE } from './scene.js';
import { ROOM, TABLES, WALLS, STATIONS, ITEMS, EYE, free, SHOULDER, hand, ahead } from './office-world.js';

// Thaddeus, in metres, facing -z. Shared with the disco.
export function makeHim(parent) {
  const him = new THREE.Group(); parent.add(him);
  for (const x of [-.09, .09]) add(him, tube(.08, .07, .75), 0x4a4a55, x, .38, 0);
  add(him, tube(.17, .21, .62), 0x3f9a86, 0, 1.05, 0); add(him, ball(.17), 0xd9a077, 0, 1.55, 0); add(him, new THREE.SphereGeometry(.18, 20, 10, 0, 6.3, 0, 1.3), 0x4a3020, 0, 1.57, .02);
  for (const x of [-.06, .06]) add(him, ball(.026), C.dark, x, 1.56, -.155); add(him, ball(.03), 0xc98a60, 0, 1.51, -.17); add(him, box(.09, .015, .02), 0x7a3a2a, 0, 1.45, -.155);
  const elbow = add(him, tube(.05, .05, .4), 0x3f9a86, -.2, 1.05, -.12); elbow.rotation.x = .9; add(him, tube(.05, .045, .1), C.white, -.2, 1.1, -.32);

  const mood = moods(him, him.children.slice(3, 9), him.children.at(-1), .0092, -1, [-.2, 1.02, -.3]);
  return { him, mood };
}

export function makeOffice(renderer) {
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e2d4, 2));
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.8); sun.position.set(-4, 11, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 11, bottom: -11, near: .5, far: 26 }); sun.shadow.normalBias = .02; scene.add(sun);

  const flat = m => { m.castShadow = false; return m; }, wood = 0xb98149, teal = 0x3f9a86, blue = 0x4a90d9;
  const sign = (text, w, h, x, y, z, turn, bg = '#f7f3e8', fg = '#1d2740') => { // a poster or label with words on it
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = text.split('|'); let size = c.height / rows.length * .62; g.font = `700 ${size}px "Trebuchet MS",sans-serif`; size *= Math.min(1, 460 / Math.max(...rows.map(r => g.measureText(r).width))); g.font = `700 ${size}px "Trebuchet MS",sans-serif`;
    rows.forEach((r, i) => g.fillText(r, 256, c.height * (i + .5) / rows.length)); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map })); m.position.set(x, y, z); m.rotation.y = turn; root.add(m);
  };
  const X = ROOM.x, Z = ROOM.z, half = ROOM.h / 2;
  flat(add(root, box(X * 2, .1, Z * 2), 0x5fa08f, 0, -.05, 0));
  for (let x = -8; x < 9; x += 2) for (let z = -5.5; z < 6; z += 2) flat(add(root, box(.96, .01, .96), 0x69ab99, x, .003, z));
  flat(add(root, box(5.4, .012, 2.6), 0xe6dcc6, 5.7, .004, -4.6)); flat(add(root, box(3.6, .012, 2.6), 0xb0483a, -6.5, .004, -4.2)); flat(add(root, box(3.4, .012, 2.2), 0xe8b64a, 1.4, .004, 5.1)); // kitchen floor, his rug, lounge rug
  for (const [w, d, x, z, c] of [[X * 2 + .4, .2, 0, -Z - .1, 0xf1e7cf], [X * 2 + .4, .2, 0, Z + .1, 0xdfe9e4], [.2, Z * 2 + .4, -X - .1, 0, 0xf3d9b8], [.2, Z * 2 + .4, X + .1, 0, 0xf1e7cf]]) { flat(add(root, box(w, ROOM.h, d), c, x, half, z)); flat(add(root, box(w + .02, .12, d + .02), wood, x, .06, z)); }
  flat(add(root, box(X * 2 + .4, .1, Z * 2 + .4), 0xfbf8ef, 0, ROOM.h + .05, 0)).receiveShadow = false;
  for (const x of [-6, -2, 2, 6]) for (const z of [-3.6, 0, 3.6]) { const m = new THREE.Mesh(box(1.4, .04, .5), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(x, ROOM.h - .02, z); root.add(m); }
  for (const z of [-3.5, -1.2, 1.1, 3.4]) { flat(add(root, box(.06, 1.4, 1.9), C.white, X - .02, 1.75, z)); flat(add(root, box(.08, 1.24, 1.74), 0x9fd4e8, X - .03, 1.75, z)); flat(add(root, box(.09, .4, .4), 0x8a9bb0, X - .04, 1.33, z - .4)); flat(add(root, box(.09, .7, .3), 0x72839a, X - .04, 1.48, z + .3)); }
  flat(add(root, box(1.1, 2.1, .06), C.hi, -1.8, 1.05, Z - .02)); add(root, ball(.04), C.white, -2.2, 1, Z - .08);

  // Whiteboard: the bars grow as you draw
  flat(add(root, box(2.6, 1.3, .05), 0xffffff, -1.5, 1.5, -Z + .02)); flat(add(root, box(2.7, .05, .08), 0x9aa3ad, -1.5, .84, -Z + .04));
  const bars = [.25, .45, .75, .3, .95].map((h, i) => flat(add(root, box(.28, h, .02), [C.hi, teal, blue, 0xd93a2b, 0x8a5cc4][i], -2.4 + i * .45, .95 + h / 2, -Z + .06)));
  sign('EMPLOYEE|OF THE MONTH:|THADDEUS', 1, .75, -5.2, 1.85, -Z + .02, 0); sign('SYNERGY', 1.2, .5, -8.98, 1.9, 3.2, Math.PI / 2, '#1d2740', '#ffd84a'); sign('NO KIDS|IN THE OFFICE', 1.1, .7, -3.6, 1.85, Z - .02, Math.PI, '#d93a2b', '#fff'); sign('YOUR MUG|IS NOT|SPECIAL', .8, .7, 6.8, 1.8, -Z + .02, 0, '#c9e265'); sign('DAYS SINCE|LAST INCIDENT: 0', 1.3, .6, -8.98, 1.85, -1.6, Math.PI / 2, '#ffd84a');

  for (const t of TABLES) {
    if (t.id === 'copier') { add(root, box(t.w, t.h, t.d), 0xd8d8dc, t.x, t.h / 2, t.z); add(root, box(t.w - .2, .12, .02), C.dark, t.x, .55, t.z - t.d / 2 - .005); continue; }
    const top = { meeting: 0xd9a566, counter: 0xf7f3e8, 'his desk': 0x7a4a2a, 'your desk': 0xffd84a }[t.id] ?? 0xc58a50;
    add(root, box(t.w, .06, t.d), top, t.x, t.h - .03, t.z);
    if (t.id === 'counter') add(root, box(t.w - .08, t.h - .06, t.d - .1), 0x3f6f8f, t.x, (t.h - .06) / 2, t.z - .04);
    else for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(root, box(.07, t.h - .06, .07), 0x4a4a55, t.x + sx * (t.w / 2 - .07), (t.h - .06) / 2, t.z + sz * (t.d / 2 - .07));
  }
  for (const t of WALLS) if (t.id === 'panel') { add(root, box(t.w, t.h, t.d), 0x7f93b8, t.x, t.h / 2, t.z); add(root, box(t.w + .02, .05, t.d + .02), 0xdfe3ea, t.x, t.h, t.z); }
  // Copier lid, hinged at the back
  const lid = new THREE.Group(); lid.position.set(-6.4, .92, 6.4); root.add(lid); add(lid, box(1.2, .07, .8), 0x5b6675, 0, .03, -.4);
  add(root, box(1.1, .01, .6), 0x9ff0d8, -6.4, .906, 6);
  const pc = (x, z, turn, c = 0x9fd4e8) => { const g = new THREE.Group(); g.position.set(x, .75, z); g.rotation.y = turn; root.add(g); add(g, box(.5, .34, .04), C.dark, 0, .32, 0); add(g, box(.46, .3, .01), c, 0, .32, .026); add(g, box(.06, .16, .05), C.dark, 0, .08, -.02); add(g, box(.24, .02, .16), C.dark); add(g, box(.5, .025, .17), C.white, 0, .012, .3); };
  pc(1.6, .25, 0, 0xc9e265); pc(-1.6, .25, 0); pc(1.6, -.25, Math.PI, 0xff9a50); pc(-1.6, -.25, Math.PI); pc(-6.9, -4.75, Math.PI);
  add(root, box(.5, .34, .34), 0xd8d8dc, -4.55, .92, 6.2); add(root, box(.34, .02, .2), C.white, -4.55, 1.1, 6.1); // printer
  add(root, box(.34, .5, .3), 0xd93a2b, 5.3, 1.1, -6.2); add(root, box(.2, .16, .02), C.dark, 5.3, 1.08, -6.04); // coffee machine
  add(root, box(.55, .34, .36), 0x5b6675, 3.5, 1.02, -6.2); add(root, box(.32, .22, .02), C.dark, 3.43, 1.02, -6.01); for (const x of [4, 5.3, 6.6]) add(root, box(1.1, .6, .35), 0x3f6f8f, x === 6.6 ? 7.7 : x - .3, 2.2, -6.3); // microwave, cupboards
  add(root, box(.8, 1.9, .8), 0xdfe6ee, 8.55, .95, -6); add(root, box(.03, .5, .04), C.dark, 8.25, 1.2, -5.58); [[8.5, 1.4, 0xffd84a], [8.7, 1.55, 0xd93a2b], [8.65, 1.25, blue]].forEach(([x, y, c]) => add(root, box(.12, .14, .01), c, x, y, -5.595)); // fridge with drawings
  add(root, box(2.4, .25, .85), 0x8a5cc4, .9, .32, 6); add(root, box(2.4, .5, .2), 0x8a5cc4, .9, .65, 6.33); for (const x of [-.25, 2.05]) add(root, box(.18, .42, .85), 0x7a4db4, x, .45, 6); // sofa
  add(root, box(.75, 1.75, .8), 0x1d2740, 3.1, .875, 6.05); add(root, box(.6, .5, .02), C.hi, 3.1, 1.3, 5.64); add(root, box(.7, .08, .3), 0xd93a2b, 3.1, .95, 5.55); sign('BLASTO', .7, .2, 3.1, 1.66, 5.64, Math.PI, '#ffd84a', '#d93a2b'); // arcade
  add(root, tube(.45, .5, .35), 0xd93a2b, -.6, .17, 5.6); add(root, ball(.33), 0xe85d75, 2.6, .2, 4.4); // beanbags
  const chair = (x, z, s = 1, c = blue) => { add(root, box(.44, .06, .44), c, x, .46, z); add(root, box(.44, .5, .06), c, x, .75, z + .2 * s); add(root, tube(.03, .03, .43), C.dark, x, .22, z); };
  for (const x of [5, 6, 7]) { chair(x, 4.2); if (x !== 6) chair(x, 2.2, -1); } chair(-6.5, -5.4, -1, 0x1d2740);
  for (const [x, z] of [[8.6, 6.1], [-8.6, 6.1], [-8.6, -6.1], [3.7, -2], [-3.7, 2]]) { const k = Math.abs(x) > 5 ? 1.25 : .6; add(root, tube(.2 * k, .15 * k, .36 * k), 0xb5553f, x, .18 * k, z); for (const [dx, y, dz, r] of [[0, .75, 0, .3], [.14, 1, .06, .22], [-.13, 1.05, -.05, .2]]) add(root, ball(r * k), 0x4f8f4a, x + dx * k, y * k, z + dz * k); }
  add(root, tube(.16, .16, .9), C.white, 1.2, .45, -6.2); add(root, tube(.13, .13, .36), 0x8fd0ff, 1.2, 1.08, -6.2);
  for (const [x, y, c] of [[-8.6, .95, 0xd9a566], [-8.6, 1.2, 0xc58a50]]) add(root, box(.4, .24, .5), c, x, y - .06, .3); add(root, box(.4, .3, .5), 0xd9a566, -8.6, .9, 1.75);
  // Everybody else, who has noticed nothing
  const crew = [[-1.6, 1.25, 0, 0xe85d75, 0x7a4a2a, 0xf0c9a0], [1.6, -1.25, Math.PI, 0xffd84a, 0x2a1a12, 0x8a5a3c], [-1.6, -1.25, Math.PI, 0x8a5cc4, 0xd9a040, 0xe8b48c]].map(([x, z, turn, shirt, hair, skin]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; root.add(g); add(g, box(.46, .06, .46), C.dark, 0, .45, 0); add(g, tube(.04, .04, .43), C.dark, 0, .22, 0); add(g, tube(.16, .2, .55), shirt, 0, .75, 0); add(g, box(.4, .5, .06), C.dark, 0, .78, .24);
    const head = new THREE.Group(); head.position.y = 1.2; g.add(head); add(head, ball(.16), skin); add(head, new THREE.SphereGeometry(.172, 20, 10, 0, 6.3, 0, 1.4), hair, 0, .015, .02); for (const x of [-.055, .055]) add(head, ball(.022), C.dark, x, .01, -.148);
    const arms = [-1, 1].map(k => { const a = add(g, tube(.045, .045, .45), shirt, k * .2, .88, -.22); a.rotation.x = 1.25; return a; }); return { head, arms };
  });
  // Where to stand for each job
  const spots = STATIONS.map(t => { const m = new THREE.Mesh(new THREE.RingGeometry(.3, .38, 32), new THREE.MeshBasicMaterial({ color: 0xc9e265, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(t.x, .02, t.z); root.add(m); return m; });

  const things = ITEMS.map(d => {
    const g = new THREE.Group(); scene.add(g);
    if (d.id === 'paper') { add(g, box(.36, .24, .28), 0xe8dcc0); add(g, box(.362, .06, .282), C.hi); add(g, box(.3, .01, .22), C.white, 0, .122); }
    if (d.id === 'doughnuts') { add(g, box(.34, .06, .3), 0xf7b6cc, 0, -.04); [0xe85d75, 0xffd84a, 0x7a4a2a, 0xf7f3e8].forEach((c, i) => { const o = add(g, new THREE.TorusGeometry(.052, .028, 10, 18), c, i % 2 ? .08 : -.08, .02, i < 2 ? .07 : -.07); o.rotation.x = Math.PI / 2; }); }
    if (d.id === 'coffee') { add(g, tube(.08, .065, .2), C.white); add(g, tube(.07, .07, .01), 0x4a2c1a, 0, .1); add(g, new THREE.TorusGeometry(.05, .014, 8, 16), C.white, .1, 0); }
    const pad = new THREE.Mesh(new THREE.RingGeometry(.2, .27, 32), new THREE.MeshBasicMaterial({ color: d.color, side: THREE.DoubleSide })); pad.rotation.x = -Math.PI / 2;
    const t = TABLES.find(t => Math.abs(d.goal.x - t.x) < t.w / 2 && Math.abs(d.goal.z - t.z) < t.d / 2); pad.position.set(d.goal.x, t.h + .008, d.goal.z); scene.add(pad);
    return { d, g, pad, padY: t.h };
  });

  // You: look down and there is the tie, the belly and somebody else's shoes.
  const me = new THREE.Group(); scene.add(me);
  add(me, tube(.2, .29, .75), C.suit, 0, .9, .08); add(me, ball(.25), C.suit, 0, .75, .02); add(me, box(.09, .42, .02), C.hi, 0, 1.05, -.18).rotation.x = -.12;
  const shoes = [-.12, .12].map(x => add(me, box(.13, .1, .3), 0xd93a2b, x, .05, -.14));
  const arms = {};
  for (const side of ['left', 'right']) { const g = new THREE.Group(); scene.add(g); arms[side] = { g, sleeve: add(g, tube(.055, .075, 1), C.suit), cuff: add(g, tube(.062, .062, .05), C.white), hand: add(g, ball(.075), C.skin) }; }

  const { him, mood } = makeHim(scene);
  // The rest of you, only ever seen from outside, when he catches you.
  const rest = new THREE.Group(); me.add(rest);
  for (const x of [-.12, .12]) add(rest, tube(.1, .085, .6), C.suit, x, .34, .05);
  add(rest, ball(.17), C.skin, 0, 1.48, .06); add(rest, box(.15, .035, .03), C.dark, 0, 1.43, -.11); for (const x of [-.06, .06]) add(rest, ball(.024), C.dark, x, 1.51, -.1);
  add(rest, tube(.24, .24, .025), C.suit, 0, 1.6, .06); add(rest, tube(.14, .16, .15), C.suit, 0, 1.68, .06);
  const spot = new THREE.Mesh(tube(.6, .6, 2.6), new THREE.MeshBasicMaterial({ color: 0xc9e265, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); scene.add(spot);
  const cam = new THREE.PerspectiveCamera(68, 1, .04, 60), v3 = (p, y = p.y) => new THREE.Vector3(p.x, y, p.z), up = new THREE.Vector3(0, 1, 0);
  let walked = 0, lidUp = 0;
  // A direction to face with clear floor behind you (for him) and to one side (for the camera).
  const roomy = s => { const d = Math.hypot(s.x, s.z) || 1, base = Math.atan2(s.x, -s.z); for (let i = 0; i < 24; i++) { const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, x = Math.sin(a), z = -Math.cos(a), px = s.x - x * 1.2, pz = s.z - z * 1.2; if (free(px, pz, .3) && [1, -1].some(k => [1.2, 2.4].every(r => free(s.x - x * .6 - k * z * r, s.z - z * .6 + k * x * r, .15)))) return [x, z]; } return [s.x / d, s.z / d]; };
  function render(s, rect, dt, now, fin) {
    let hop = 0; rest.visible = fin !== undefined;
    if (fin !== undefined) { // turn your back to the middle of the room, where there is space for him and his sword
      const [fx, fz] = roomy(s), gap = fin < POKE ? 1.22 : 1.12;
      s = { ...s, v: 0, yaw: Math.atan2(fx, -fz), watcher: { ...s.watcher, x: s.x - fx * gap, z: s.z - fz * gap, y: 0, yaw: Math.atan2(fx, -fz) } };
      hop = fin > POKE ? Math.sin(Math.min(1, (fin - POKE) / .75) * Math.PI) * .6 : 0;
    }
    me.position.y = hop; for (const a of Object.values(arms)) a.g.position.y = hop;
    walked += Math.abs(s.v) * dt; const bob = Math.sin(walked * 7) * .022;
    things.forEach(({ d, g, pad }, i) => { const o = s.items[i]; g.position.set(o.x, o.y, o.z); g.rotation.y = -o.yaw; pad.visible = o.at !== 'done'; pad.scale.setScalar(o.at === 'held' ? 1.15 + Math.sin(now * 6) * .15 : 1); });
    me.position.set(s.x, hop, s.z); me.rotation.y = -s.yaw;
    shoes.forEach((m, i) => { m.position.z = -.14 + (Math.abs(s.v) > .1 ? Math.sin(walked * 3.5 + i * Math.PI) * .16 : 0); });
    for (const side of ['left', 'right']) {
      const a = arms[side], sign = side === 'left' ? -1 : 1, from = v3(ahead(s, sign * Math.PI / 2, .24), SHOULDER), to = v3(hand(s, side)), dir = to.clone().sub(from), len = dir.length(); dir.normalize();
      a.hand.position.copy(to); a.cuff.position.copy(to).addScaledVector(dir, -.08); a.sleeve.position.copy(from).addScaledVector(dir, (len - .09) / 2); a.sleeve.scale.y = len - .09;
      a.sleeve.quaternion.setFromUnitVectors(up, dir); a.cuff.quaternion.copy(a.sleeve.quaternion);
    }
    spots.forEach((m, i) => { m.visible = !s.tasks[i].done && fin === undefined; m.scale.setScalar(s.at === STATIONS[i].id ? 1 : 1 + Math.sin(now * 4) * .08); });
    const copying = s.at === 'copy', chart = s.tasks[2]; lidUp += ((copying && s.tasks[1].open ? 1.15 : copying ? .12 : 0) - lidUp) * Math.min(1, dt * 14); lid.rotation.x = lidUp;
    bars.forEach((b, i) => { const k = Math.max(.04, Math.min(1, chart.n / STATIONS[2].need * 5 - i)), h = b.geometry.parameters.height; b.scale.y = k; b.position.y = .95 + h * k / 2; });
    crew.forEach((c, i) => { c.head.rotation.y = Math.sin(now * .5 + i * 2) * .25 + (s.rage ? Math.sin(now * 9) * .5 : 0); c.arms.forEach((a, k) => { a.rotation.x = 1.25 + Math.max(0, Math.sin(now * 9 + i + k * Math.PI)) * .12; }); });
    const mad = !!s.rage; spot.visible = mad && fin === undefined;
    if (mad) { spot.position.set(s.rage.spot.x, 1.3, s.rage.spot.z); spot.material.opacity = .28 + Math.sin(now * 8) * .14; }
    him.position.set(s.watcher.x, s.watcher.y + (mad ? Math.abs(Math.sin(now * 13)) * .07 : 0), s.watcher.z); him.rotation.x = mad ? .16 : 0; him.rotation.order = 'YXZ'; him.rotation.y = -s.watcher.yaw;
    him.position.y += mood(s.sus, mad, -Math.atan2(s.x - s.watcher.x, -(s.z - s.watcher.z)) + s.watcher.yaw, fin, dt, now); if (fin !== undefined) him.position.y = 0;
    const eye = ahead(s, 0, .06); cam.position.set(eye.x, EYE + bob, eye.z); cam.rotation.set(s.look.pitch, -s.yaw, Math.sin(walked * 3.5) * .006, 'YXZ');
    if (fin !== undefined) { // film it from whichever side has more room
      const mx = (s.x + s.watcher.x) / 2, mz = (s.z + s.watcher.z) / 2, keep = (v, m) => Math.max(-m, Math.min(m, v));
      const [a, b] = [1, -1].map(k => { const x = keep(mx + k * Math.cos(s.yaw) * 2.5, ROOM.x - .3), z = keep(mz + k * Math.sin(s.yaw) * 2.5, ROOM.z - .3); return { x, z, d: Math.hypot(x - mx, z - mz) * (free(x, z, .15) ? 1 : .3) }; });
      const p = a.d >= b.d ? a : b; cam.position.set(p.x, 1.6, p.z); cam.lookAt(mx, 1.05, mz);
    }
    cam.aspect = rect.w / rect.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const y = innerHeight - rect.y - rect.h; renderer.shadowMap.needsUpdate = true;
    renderer.setViewport(rect.x, y, rect.w, rect.h); renderer.setScissor(rect.x, y, rect.w, rect.h); renderer.setClearColor(0x9fd4e8); renderer.render(scene, cam);
  }
  function toScreen(rect, p) {
    const q = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(cam.matrixWorldInverse), front = q.z < -.05, side = Math.sign(q.x) || 1; q.applyMatrix4(cam.projectionMatrix);
    return { x: rect.x + (q.x + 1) / 2 * rect.w, y: rect.y + (1 - q.y) / 2 * rect.h, front, side, seen: front && Math.abs(q.x) < .92 && Math.abs(q.y) < .9 };
  }
  return { render, toScreen, goalY: i => things[i].padY };
}
