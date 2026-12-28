// The 3D world: chunky toy shapes, one scene, viewed by many cameras.
import * as THREE from 'three';
import { W, BODY, HIDE, roofH, bodyPt, handPt } from './world.js';

const MAN = 1; // extra layer, so the corner view can show only the man
export const C = { sky: 0x9fd4e8, grass: 0x7fb458, suit: 0x33426b, skin: 0xf0b98d, hi: 0xff7a1a, wood: 0xb98149, brick: 0xe9dcc0, roof: 0x9c5a44, shingle: 0x5b4a5e, white: 0xf7f3e8, dark: 0x2a2a33 };
const mats = {};
const mat = c => mats[c] ||= new THREE.MeshLambertMaterial({ color: c });
export function add(parent, geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = r => new THREE.SphereGeometry(r, 20, 14);
// Thaddeus's feelings, shared by both levels. `u` is the size of one unit, `front` is which way he faces along z.
// His head turns to stare, reddens and frowns as suspicion climbs; each mistake makes him jump; when he snaps, out comes the sword.
export function moods(him, faceParts, mug, u, front, at) {
  const head = new THREE.Group(), y0 = faceParts[0].position.y; head.position.y = y0; him.add(head);
  for (const p of faceParts) { p.position.y -= y0; head.add(p); }
  const skin = faceParts[0].material = faceParts[0].material.clone(), calm = skin.color.clone(), red = new THREE.Color(0xe0402c);
  const brows = [-1, 1].map(k => { const b = add(head, box(9 * u, 2.4 * u, 2.5 * u), 0x2a1a12, k * 6.5 * u, 0, front * 19.5 * u); b.userData.k = k; return b; });
  const sword = new THREE.Group(); him.add(sword); sword.position.set(...at);
  add(sword, box(5 * u, 2 * u, 70 * u), 0xdfe6ee, 0, 0, front * 44 * u); add(sword, box(3 * u, 1.8 * u, 8 * u), 0xdfe6ee, 0, 0, front * 82 * u);
  add(sword, box(24 * u, 5 * u, 5 * u), 0xffd84a, 0, 0, front * 8 * u); add(sword, box(5 * u, 5 * u, 16 * u), 0x7a4a2a, 0, 0, -front * 2 * u);
  let last = 0, jolt = 0;
  return (sus, mad, stare, finale, dt, now) => {
    if (sus - last > .8) jolt = 1; last = sus; jolt = Math.max(0, jolt - dt * 2.4);
    const k = mad ? 1 : Math.min(1, sus / 90); skin.color.copy(calm).lerp(red, mad ? 1 : k * .7);
    for (const b of brows) { b.position.y = (8 - 3 * k) * u; b.rotation.z = b.userData.k * k * .6; }
    const turn = sus >= 12 && !mad ? Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(stare), Math.cos(stare)))) : 0; head.rotation.y += (turn - head.rotation.y) * Math.min(1, dt * 9);
    mug.visible = !mad; sword.visible = mad;
    const poke = finale === undefined ? 0 : finale < POKE - .15 ? -.5 * Math.min(1, finale / .3) : finale < POKE ? 1 : Math.max(.25, 1 - (finale - POKE) * 1.5);
    sword.rotation.x = finale === undefined ? -front * (.9 + Math.sin(now * 11) * .35) : 0;
    sword.position.set(at[0], at[1], at[2] + front * poke * 24 * u);
    return Math.sin(jolt * Math.PI) * 16 * u; // how high he jumps
  };
}
export const POKE = .6; // seconds from being caught to the sword arriving
export const tube = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 18);

export function makeWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false;
  renderer.setScissorTest(true);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa870, 1.9);
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
  sun.position.set(300, 900, 700); sun.target.position.set(750, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.001; sun.shadow.normalBias = 2;
  Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 700, bottom: -500, near: 10, far: 2500 });
  hemi.layers.enable(MAN); sun.layers.enable(MAN);
  scene.add(hemi, sun, sun.target);

  // Garden
  add(scene, box(6000, 20, 2600), C.grass, 750, -10, 100).castShadow = false;
  for (let x = -300; x < 900; x += 60) add(scene, box(44, 90, 8), C.white, x, 45, -330);
  add(scene, box(1220, 10, 8), C.white, 285, 60, -325);
  for (const [x, z, r] of [[60, -230, 60], [700, -260, 75], [330, -420, 95], [-160, -160, 55]]) {
    add(scene, tube(9, 12, 110), C.wood, x, 55, z); add(scene, ball(r), 0x4f8f4a, x, 120 + r * 0.6, z);
  }
  // House: a gable roof running away from the camera
  const { eave, ridge } = W, far = 2 * ridge.x - eave.x, top = roofH(ridge.x);
  add(scene, box(far - eave.x - 30, eave.h, 330), C.brick, ridge.x, eave.h / 2, -140);
  const gable = new THREE.Shape([[eave.x - 8, eave.h - 3], [ridge.x, top], [far + 8, eave.h - 3]].map(p => new THREE.Vector2(...p)));
  add(scene, new THREE.ExtrudeGeometry(gable, { depth: 360, bevelEnabled: false }), C.roof, 0, 0, -315);
  add(scene, box(70, 130, 6), C.hi, 1230, 65, 28); add(scene, ball(5), C.white, 1255, 65, 34);
  for (const x of [1030, 1420]) { add(scene, box(84, 74, 6), C.white, x, 130, 28); add(scene, box(70, 60, 8), 0x6fa9c4, x, 130, 29); }
  // Thaddeus's made-up house: chimney, attic window, porch, flowers, mailbox, gnome
  add(scene, box(60, 150, 60), 0xb5553f, 1330, top - 10, -210); add(scene, box(74, 14, 74), C.white, 1330, top + 70, -210);
  add(scene, tube(26, 26, 6), C.white, ridge.x, eave.h + 48, 46).rotation.x = Math.PI / 2; add(scene, tube(20, 20, 8), 0x6fa9c4, ridge.x, eave.h + 48, 47).rotation.x = Math.PI / 2;
  add(scene, box(130, 10, 60), 0x3f9a86, 1230, 152, 55); add(scene, box(120, 12, 60), 0xc9bfa8, 1230, 5, 58);
  for (const x of [1174, 1286]) add(scene, tube(4, 4, 142), C.white, x, 76, 80);
  for (const x of [1030, 1420]) { add(scene, box(100, 16, 20), C.wood, x, 84, 36); for (let i = -2; i < 3; i++) add(scene, ball(9), [0xe85d75, 0xffd84a, 0xf7f3e8][(i + 2) % 3], x + i * 19, 97, 38); }
  add(scene, box(7, 62, 7), C.wood, 800, 31, -120); add(scene, box(28, 26, 44), 0xd93a2b, 800, 74, -120);
  add(scene, new THREE.ConeGeometry(13, 34, 16), 0x4a90d9, 130, 17, -90); add(scene, ball(9), C.skin, 130, 38, -90); add(scene, new THREE.ConeGeometry(10, 26, 16), 0xd93a2b, 130, 55, -90); add(scene, ball(6), C.white, 130, 33, -83);
  // Ladder and supplies
  const L = new THREE.Group(); scene.add(L);
  for (const z of [-24, 14]) add(L, box(7, 275, 6), C.wood, W.ladderX + 8, 137, z);
  for (let y = 18; y < 265; y += 24) add(L, box(6, 6, 38), 0xe0b070, W.ladderX + 8, y, -5);
  add(scene, box(90, 20, 60), C.wood, W.pile.x, 10, -8);
  for (let i = 0; i < 6; i++) add(scene, box(60, 5, 40), C.shingle, W.pile.x + (i % 2) * 5, 23 + i * 5, -8);

  // Slots on the roof
  const slope = Math.atan(W.slope);
  const slots = W.slots.map(x => {
    const g = new THREE.Group(); g.position.set(x, roofH(x), 8); g.rotation.z = slope; scene.add(g);
    const hole = add(g, box(58, 3, 46), 0xffd84a, 0, 1), tile = add(g, box(62, 7, 52), C.shingle, 0, 4);
    const nails = new THREE.Group(); g.add(nails);
    for (const nx of [-18, 18]) add(nails, tube(4, 4, 4), C.white, nx, 9, 10);
    return { hole, tile, nails };
  });

  // The man. Baggy coat, small shoes, unconvincing moustache.
  const man = new THREE.Group(); scene.add(man);
  const feet = [-15, 15].map(x => {
    const g = new THREE.Group(); man.add(g); g.position.x = x;
    add(g, tube(15, 13, 62), C.suit, 0, 40, 0); add(g, box(20, 10, 30), 0xd93a2b, 0, 5, 6); add(g, box(21, 4, 31), C.white, 0, 2, 6);
    return g;
  });
  add(man, tube(25, 36, 92), C.suit, 0, 104, 0);
  add(man, ball(29), C.suit, 0, 78, 4).scale.set(1.2, .8, 1);   // the middle kid
  add(man, ball(25), C.suit, 0, 138, 0).scale.set(1.35, .7, 1); // the shoulders kid
  add(man, box(18, 52, 4), C.white, 0, 122, 26).rotation.x = -.13; add(man, box(8, 46, 4), C.hi, 0, 120, 29).rotation.x = -.13;
  for (const y of [94, 76]) add(man, ball(3.4), 0xffd84a, 0, y, 35);
  const head = new THREE.Group(); head.position.y = BODY.head; man.add(head);
  add(head, ball(23), C.skin);
  for (const x of [-8, 8]) { add(head, ball(5.5), C.white, x, 3, 19); add(head, ball(2.8), C.dark, x, 3, 24); }
  add(head, box(24, 6, 5), C.dark, 0, -9, 22); add(head, ball(4), 0xe89a75, 0, -3, 24);
  add(head, new THREE.SphereGeometry(25, 20, 10, 0, 6.3, 0, 1.5), 0xffd84a, 0, 5, 0); add(head, tube(31, 31, 3), 0xffd84a, 0, 7, 3);

  const arms = {};
  for (const [side, dx] of [['left', -24], ['right', 24]]) {
    const g = new THREE.Group(); scene.add(g);
    const sleeve = add(g, tube(9, 12, 1), C.suit), hand = new THREE.Group(); g.add(hand);
    add(hand, ball(10), C.skin); arms[side] = { g, sleeve, hand, dx };
  }
  const held = add(arms.left.hand, box(60, 6, 46), C.shingle, 0, -9, 4);
  const gun = new THREE.Group(); arms.right.hand.add(gun);
  add(gun, box(14, 20, 12), C.hi, 0, 0, 8); add(gun, box(8, 18, 8), C.dark, 0, -16, 8);

  // The same four kids, once they have come apart
  const kids = new THREE.Group(); scene.add(kids);
  [0xd93a2b, 0x4a90d9, 0xc9e265, 0x9c6ad0].forEach((c, i) => {
    const k = new THREE.Group(); k.position.x = i * 52 - 78; kids.add(k);
    add(k, tube(12, 16, 34), c, 0, 24); add(k, ball(15), C.skin, 0, 52); add(k, ball(15.5), [0x5a3a22, 0xe0b050, 0x2a2a33, 0xa8492c][i], 0, 57, -4);
    for (const x of [-5, 5]) add(k, ball(2.4), C.dark, x, 52, 14);
  });
  for (const o of [man, arms.left.g, arms.right.g, kids]) o.traverse(n => n.layers.enable(MAN));

  // Thaddeus, in the garden with a mug
  const him = new THREE.Group(); scene.add(him);
  for (const x of [-9, 9]) add(him, tube(8, 7, 56), 0x6b7a8f, x, 28, 0);
  add(him, tube(17, 21, 62), 0x3f9a86, 0, 86, 0); add(him, ball(19), 0xd9a077, 0, 136, 0);
  add(him, new THREE.SphereGeometry(20, 20, 10, 0, 6.3, 0, 1.3), 0x4a3020, 0, 138, -2);
  for (const x of [-6, 6]) add(him, ball(3), C.dark, x, 137, 17);
  add(him, tube(6, 6, 46), 0x3f9a86, 20, 88, 10).rotation.x = -.6; add(him, tube(8, 7, 14), C.white, 21, 74, 27);

  for (const [x, y, r] of [[52, 34, 40], [88, 40, 44], [118, 28, 34]]) add(scene, ball(r), 0x3f8045, x, y, -75);
  const mug = him.children.at(-1), spot = new THREE.Mesh(tube(34, 34, 260), new THREE.MeshBasicMaterial({ color: 0xc9e265, transparent: true, opacity: .4, depthWrite: false })); scene.add(spot);
  const mood = moods(him, him.children.slice(3, 7), mug, 1, 1, [21, 74, 27]);
  // Little one-shot bits that fly about
  const bits = [];
  function burst(x, h, color, n = 8) {
    for (let i = 0; i < n; i++) { const m = add(scene, box(8, 5, 8), color, x, h, 20); m.userData = { vx: (Math.random() - .5) * 260, vy: 120 + Math.random() * 200, t: 1.2 }; bits.push(m); }
  }
  let shown = false, stride = 0;

  function update(st, dt, now) {
    const { s, phase } = st, fin = phase === 'caught' ? st.finale ?? 9 : undefined, apart = fin > POKE + .75 || (s.mode === 'down' && s.h < 5);
    man.visible = arms.left.g.visible = arms.right.g.visible = !apart; kids.visible = apart;
    if (fin === undefined) kids.position.set(Math.min(s.x, 780), 0, 30); else kids.position.set(s.x, s.h, 30);
    kids.children.forEach((k, i) => { k.position.y = Math.abs(Math.sin(now * 7 + i)) * 14; k.rotation.y = Math.sin(now * 3 + i * 2) * .6; });
    const hop = fin > POKE ? Math.sin(Math.min(1, (fin - POKE) / .75) * Math.PI) * 90 : 0; for (const a of Object.values(arms)) a.g.position.y = hop;
    man.position.set(s.x, s.h + hop, 0); man.rotation.z = -s.th;
    stride += (Math.abs(s.vx) + (s.mode === 'ladder' ? Math.abs(s.h - (update.h ?? s.h)) / Math.max(dt, .001) : 0)) * dt * .09; update.h = s.h;
    feet.forEach((f, i) => { const moving = Math.abs(s.vx) > 8 || s.mode === 'ladder'; f.position.y = moving ? Math.max(0, Math.sin(stride + i * Math.PI)) * 13 : 0; });
    head.rotation.y = Math.max(-.7, Math.min(.7, (s.watcher.x - s.x) / 400)) * (s.watcher.watching ? 1 : .2);
    const sh = bodyPt(s, BODY.shoulder);
    for (const side of ['left', 'right']) {
      const a = arms[side], p = handPt(s, side), from = new THREE.Vector3(sh.x + a.dx * Math.cos(s.th), sh.h - a.dx * Math.sin(s.th), 14), to = new THREE.Vector3(p.x, p.h, 34);
      a.hand.position.copy(to); const d = to.clone().sub(from), len = Math.max(1, d.length());
      a.sleeve.position.copy(from).addScaledVector(d, .5); a.sleeve.scale.y = len; a.sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    }
    held.visible = s.holding;
    s.slots.forEach((o, i) => {
      const v = slots[i]; v.hole.visible = o.s === 0; v.tile.visible = o.s > 0; v.nails.visible = o.s === 2;
      v.tile.rotation.z = o.s === 1 ? Math.sin(now * 14) * (o.t < 5 ? .12 : .03) : 0;
    });
    const mad = !!s.rage; spot.visible = mad && phase === 'play';
    if (mad) { spot.position.set(s.rage.spot.x, s.rage.spot.h + 130, 0); spot.material.opacity = .3 + Math.sin(now * 8) * .15; }
    him.position.set(s.watcher.x + (mad ? Math.sin(now * 45) * 2 : 0), s.watcher.h + (mad ? Math.abs(Math.sin(now * 14)) * 9 : 0), s.watcher.h > 0 ? 30 : mad ? 45 : 90);
    const face = s.watcher.watching ? Math.sign(s.x - s.watcher.x || 1) * 1.1 : -s.watcher.dir * .2 + Math.PI;
    him.rotation.y += (face - him.rotation.y) * Math.min(1, dt * 7);
    him.position.y += mood(s.sus, mad, (Math.sign(s.x - s.watcher.x) || 1) * 1.3 - him.rotation.y, fin, dt, now);
    if (fin !== undefined) { const side = Math.sign(s.watcher.x - s.x) || 1; him.position.set(s.x + side * (fin < POKE ? 128 : 118), s.watcher.h, 0); him.rotation.y = -side * Math.PI / 2; }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i], u = b.userData; u.vy -= 700 * dt; b.position.x += u.vx * dt; b.position.y += u.vy * dt; b.rotation.z += dt * 8;
      if ((u.t -= dt) < 0) { scene.remove(b); b.geometry.dispose(); bits.splice(i, 1); }
    }
    renderer.shadowMap.needsUpdate = true;
  }

  const FOV = 24, cam = new THREE.PerspectiveCamera(FOV, 1, 10, 9000);
  // view: { x, h } centre, { w, hh } world size that must fit, rect in CSS pixels
  function aimCamera(v) {
    const { rect: r } = v, aspect = r.w / r.h, high = Math.max(v.hh, v.w / aspect), d = high / 2 / Math.tan(FOV * Math.PI / 360);
    cam.aspect = aspect; cam.position.set(v.x, v.h + d * .16, d * .987); cam.lookAt(v.x, v.h, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return r.h / high; // pixels per world unit
  }
  function render(v) {
    aimCamera(v); const r = v.rect, y = innerHeight - r.y - r.h;
    cam.layers.set(v.onlyMan ? MAN : 0);
    renderer.setViewport(r.x, y, r.w, r.h); renderer.setScissor(r.x, y, r.w, r.h);
    renderer.setClearColor(v.onlyMan ? 0xc9e265 : C.sky); renderer.render(scene, cam);
  }
  function toScreen(v, x, h, z = 0) {
    aimCamera(v); const p = new THREE.Vector3(x, h, z).project(cam), r = v.rect;
    return { x: r.x + (p.x + 1) / 2 * r.w, y: r.y + (1 - p.y) / 2 * r.h };
  }
  const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); };
  return { renderer, update, render, toScreen, scaleOf: aimCamera, burst, resize, C };
}
