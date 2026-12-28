// The disco, seen from the front so everyone can watch the suit dance.
import * as THREE from 'three';
import { add, box, ball, tube, C, POKE } from './scene.js';
import { makeHim } from './office-scene.js';
import { ROOM, FLOOR, BLOCKS, SHOULDER, ARM } from './dance-world.js';

const COL = { left: 0x4fb8ff, right: 0xff8a3a, head: 0xffd84a, legs: 0xc9e265, good: 0xffffff, off: 0x2b3050 };
const glow = c => new THREE.MeshBasicMaterial({ color: c });

export function makeDance(renderer) {
  const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight(0xcfd4ff, 0x5a4a7a, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0e0, 1.5); sun.position.set(-2, 8, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 20 }); scene.add(sun);
  const X = ROOM.x, back = ROOM.back;
  add(scene, box(X * 2 + 2, .1, 14), 0x3a3358, 0, -.07, 0); add(scene, box(X * 2 + .4, 6, .2), 0x4a3f78, 0, 3, back - .1);
  for (const k of [-1, 1]) { add(scene, box(.2, 6, 10), 0x40386a, k * (X + .1), 3, back + 5); }

  // The floor tells the legs where to go
  const tiles = [];
  for (let x = -FLOOR.x; x <= FLOOR.x; x++) for (let z = -FLOOR.z; z <= FLOOR.z; z++) { const m = new THREE.Mesh(box(.94, .06, .94), new THREE.MeshLambertMaterial({ color: 0x5a5290, emissive: 0x000000 })); m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m); tiles.push({ x, z, m }); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: COL.legs, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .045; scene.add(ring);
  const feet = [-.17, .17].map(x => { const m = new THREE.Mesh(box(.2, .01, .4), glow(0x1d2740)); scene.add(m); m.userData.x = x; return m; });

  // Neon sign: he strikes the next pose, one colour per player
  const sign = new THREE.Group(); sign.position.set(0, 3.15, back + .14); scene.add(sign);
  add(sign, box(4.3, 3.1, .1), 0x15172b, 0, 0, 0); for (const y of [-1.55, 1.55]) add(sign, box(4.4, .1, .16), 0xb98149, 0, y, .02); for (const x of [-2.15, 2.15]) add(sign, box(.1, 3.1, .16), 0xb98149, x, 0, .02);
  const bulbs = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(ball(.09), glow(COL.off)); m.position.set(-1.75 + i * .5, 1.33, .14); sign.add(m); return m; });
  const neon = new THREE.Group(); neon.position.set(0, -.62, .12); sign.add(neon);
  const bar = (parent, color, len, r = .055) => { const m = new THREE.Mesh(tube(r, r, len), glow(color)); parent.add(m); return m; };
  const spine = new THREE.Group(); neon.add(spine); const body = bar(spine, COL.head, .75); body.position.y = .38;
  const headRing = new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 10, 28), glow(COL.head)); headRing.position.y = 1.08; spine.add(headRing); const brim = new THREE.Mesh(box(.62, .06, .04), glow(COL.head)); brim.position.y = 1.3; spine.add(brim); const hat = new THREE.Mesh(box(.36, .2, .04), glow(COL.head)); hat.position.y = 1.42; spine.add(hat);
  const yoke = new THREE.Mesh(box(.6, .09, .05), glow(COL.head)); yoke.position.y = .7; spine.add(yoke);
  const limb = {}; for (const side of ['left', 'right']) { const p = new THREE.Group(); p.position.set(side === 'left' ? -.3 : .3, .7, 0); spine.add(p); const a = bar(p, COL[side], .8, .065); a.position.y = .4; const h = new THREE.Mesh(ball(.12), glow(COL[side])); h.position.y = .85; p.add(h); limb[side] = { p, parts: [a, h] }; }
  const legs = [-1, 1].map(k => { const p = new THREE.Group(); p.rotation.z = Math.PI + k * .35; neon.add(p); const a = bar(p, COL.legs, .62); a.position.y = .3; return a; });
  const board = document.createElement('canvas'); board.width = 1024; board.height = 160; const g = board.getContext('2d'), map = new THREE.CanvasTexture(board); map.colorSpace = THREE.SRGBColorSpace;
  const words = new THREE.Mesh(new THREE.PlaneGeometry(4, .625), new THREE.MeshBasicMaterial({ map })); words.position.set(0, -1.95, .1); sign.add(words); add(sign, box(4.2, .78, .08), 0x0f1628, 0, -1.95, .03); let written = '';
  function write(text, color) { if (text + color === written) return; written = text + color; g.fillStyle = '#0f1628'; g.fillRect(0, 0, 1024, 160); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 104; g.font = `700 ${size}px "Trebuchet MS",sans-serif`; size *= Math.min(1, 960 / g.measureText(text).width); g.font = `700 ${size}px "Trebuchet MS",sans-serif`; g.fillText(text, 512, 84); map.needsUpdate = true; }

  // DJ, speakers, mirror ball, crowd
  const [booth, ...stacks] = BLOCKS; add(scene, box(booth.w, booth.h, booth.d), 0x1d2740, booth.x, booth.h / 2, booth.z); const eq = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(box(.16, 1, .02), glow([0xff5fa8, 0x4fe0d0, 0xffd84a][i % 3])); m.position.set(-1.27 + i * .23, .15, booth.z + booth.d / 2 + .02); scene.add(m); return m; });
  for (const x of [-.8, .8]) add(scene, tube(.3, .3, .05), C.dark, x, booth.h + .02, booth.z);
  const cones = []; for (const t of stacks) { add(scene, box(t.w, t.h, t.d), 0x22243a, t.x, t.h / 2, t.z); for (const [y, r] of [[.6, .42], [1.55, .34]]) { const m = add(scene, tube(r, r * .7, .12), 0x5b6675, t.x, y, t.z + t.d / 2 + .04); m.rotation.x = Math.PI / 2; const c = add(scene, ball(r * .35), 0xdfe3ea, t.x, y, t.z + t.d / 2 + .08); cones.push(m, c); } }
  const mirror = new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 2), new THREE.MeshLambertMaterial({ color: 0xdfe6ee, flatShading: true, emissive: 0x555a70 })); mirror.position.set(-3.4, 4.5, -2); scene.add(mirror); add(scene, tube(.015, .015, 1.4), C.white, -3.4, 5.5, -2);
  const flecks = Array.from({ length: 34 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ color: [0xffffff, 0xff9ad0, 0x9ff0e8, 0xffe58a][i % 4], transparent: true, opacity: .5, depthWrite: false })); scene.add(m); return m; });
  const beams = [0xff5fa8, 0x4fe0d0, 0xffd84a, 0x8a6cff].map((c, i) => { const p = new THREE.Group(); p.position.set(-4.5 + i * 3, 5.8, -3); scene.add(p); const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .75, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide })); m.position.y = -3.5; p.add(m); return p; });
  const strips = []; for (const k of [-1, 1]) for (let z = -3.8; z < 4; z += 1.5) { const m = new THREE.Mesh(box(.04, 4.4, .09), glow(k < 0 ? 0xff5fa8 : 0x4fe0d0)); m.position.set(k * (X - .02), 2.6, z); scene.add(m); strips.push(m); }
  const person = (x, y, z, shirt, hair, skin, turn = 0) => { const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = turn; scene.add(p); for (const k of [-.09, .09]) add(p, tube(.08, .07, .7), 0x33344a, k, .35, 0); add(p, tube(.16, .2, .58), shirt, 0, .98, 0); add(p, ball(.16), skin, 0, 1.44, 0); add(p, new THREE.SphereGeometry(.172, 20, 10, 0, 6.3, 0, 1.35), hair, 0, 1.46, -.02); for (const k of [-.055, .055]) add(p, ball(.022), C.dark, k, 1.45, .148);
    const arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(k * .19, 1.2, 0); p.add(a); add(a, tube(.045, .045, .45), shirt, 0, .22, 0); add(a, ball(.06), skin, 0, .47, 0); a.userData.k = k; return a; }); return { p, arms, y }; };
  const dj = person(0, .25, -4.75, 0xffd84a, 0x2a1a12, 0x8a5a3c); add(dj.p, new THREE.TorusGeometry(.18, .03, 8, 20, Math.PI), 0xd93a2b, 0, 1.5, 0); for (const k of [-.18, .18]) add(dj.p, ball(.06), 0xd93a2b, k, 1.46, 0);
  const crowd = [[-5.7, -1.6, 0xe85d75, 0x7a4a2a, 0xf0c9a0], [-6, .6, 0x4a90d9, 0xd9a040, 0xe8b48c], [5.8, -1.8, 0x8a5cc4, 0x2a1a12, 0x8a5a3c], [6, .2, 0xff9a50, 0x5a3a22, 0xd9a077], [5.7, 2.2, 0x3f9a86, 0xa8492c, 0xf0c9a0], [-5.7, 2.8, 0xffd84a, 0x2a2a33, 0xc98a60]].map(([x, z, a, b, c]) => person(x, 0, z, a, b, c, x < 0 ? 1.1 : -1.1));

  // The suit, and the four kids inside it
  const man = new THREE.Group(); scene.add(man);
  const shoes = [-.15, .15].map(x => { const p = new THREE.Group(); p.position.x = x; man.add(p); add(p, tube(.14, .12, .6), C.suit, 0, .38, 0); add(p, box(.19, .1, .29), 0xd93a2b, 0, .05, .06); add(p, box(.2, .04, .3), C.white, 0, .02, .06); return p; });
  const torso = new THREE.Group(); torso.position.y = .55; man.add(torso);
  add(torso, tube(.24, .34, .88), C.suit, 0, .44, 0); add(torso, ball(.28), C.suit, 0, .18, .04).scale.set(1.2, .8, 1); add(torso, ball(.24), C.suit, 0, .76, 0).scale.set(1.35, .7, 1);
  add(torso, box(.17, .5, .04), C.white, 0, .6, .25).rotation.x = -.13; add(torso, box(.08, .44, .04), C.hi, 0, .58, .28).rotation.x = -.13; for (const y of [.33, .16]) add(torso, ball(.032), 0xffd84a, 0, y, .34);
  const head = new THREE.Group(); head.position.y = 1.1; torso.add(head); add(head, ball(.22), C.skin); for (const x of [-.076, .076]) { add(head, ball(.052), C.white, x, .03, .18); add(head, ball(.027), C.dark, x, .03, .228); }
  add(head, box(.23, .057, .05), C.dark, 0, -.085, .21); add(head, ball(.038), 0xe89a75, 0, -.03, .23); add(head, tube(.31, .31, .03), C.suit, 0, .12, 0); add(head, tube(.18, .21, .2), C.suit, 0, .22, 0); add(head, tube(.213, .213, .04), C.hi, 0, .15, 0);
  const arms = {}; for (const side of ['left', 'right']) { const p = new THREE.Group(); p.position.set(side === 'left' ? -SHOULDER.x : SHOULDER.x, SHOULDER.y - .55, .06); torso.add(p); add(p, tube(.085, .115, ARM), C.suit, 0, ARM / 2, 0); add(p, tube(.092, .092, .05), C.white, 0, ARM - .02, 0); const h = add(p, ball(.1), C.skin, 0, ARM + .06, 0); arms[side] = { p, h }; }
  const kids = new THREE.Group(); scene.add(kids); [0xd93a2b, 0x4a90d9, 0xc9e265, 0x9c6ad0].forEach((c, i) => { const k = new THREE.Group(); k.position.x = i * .5 - .75; kids.add(k); add(k, tube(.115, .15, .32), c, 0, .23); add(k, ball(.143), C.skin, 0, .5); add(k, ball(.147), [0x5a3a22, 0xe0b050, 0x2a2a33, 0xa8492c][i], 0, .54, -.04); for (const x of [-.05, .05]) add(k, ball(.023), C.dark, x, .5, .133); });

  const { him, mood } = makeHim(scene);
  const spot = new THREE.Mesh(tube(.6, .6, 3), new THREE.MeshBasicMaterial({ color: 0xc9e265, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); scene.add(spot);
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 60), tint = new THREE.Color(), white = new THREE.Color(0xffffff); let camX = 0, camZ = 0, stride = 0, flash = 0, seen = null;

  function render(s, rect, dt, now, fin) {
    const m = s.move, beat = s.beat, thump = Math.max(0, 1 - (beat % 1) * 2.2), left = m ? m.at - beat : 0;
    // tiles: a quiet pattern that shifts on the beat, a bright one to stand on, and a show after a perfect move
    if (s.last && s.last.beat !== seen) { seen = s.last.beat; flash = 1; } flash = Math.max(0, flash - dt * 1.3);
    const perfect = s.last && !s.last.miss.length, legsOn = m?.on.legs;
    for (const t of tiles) {
      const h = ((t.x * 3 + t.z * 5 + Math.floor(beat)) % 6 + 6) % 6 / 6, here = m && t.x === m.tile[0] && t.z === m.tile[1]; tint.setHSL(.72 + h * .22, .55, .12 + thump * .05);
      if (s.rage) tint.setRGB(.35 + thump * .25, .02, .02); else if (flash > 0 && perfect) tint.setHSL((h + now) % 1, .9, .15 + flash * .4); else if (flash > .3 && s.last?.miss.includes('legs')) tint.setRGB(flash * .6, .03, .05);
      if (here) tint.set(legsOn ? 0xffffff : COL.legs).multiplyScalar(.75 + thump * .25); t.m.material.emissive.copy(tint); t.m.position.y = here ? .02 : 0;
    }
    ring.visible = !!m; feet.forEach(f => { f.visible = !!m; if (m) f.position.set(m.tile[0] + f.userData.x, .062, m.tile[1]); });
    if (m) { const k = .68 + Math.max(0, left) / (m.at - m.from) * 1.1; ring.position.set(m.tile[0], .07, m.tile[1]); ring.scale.setScalar(k); }
    // sign
    sign.rotation.z = Math.sin(now * .7) * .004; const paint = (list, part) => list.forEach(o => o.material.color.set(!m ? COL.off : m.on[part] ? COL.good : COL[part]).multiplyScalar(!m || m.on[part] ? 1 : .8 + thump * .2));
    paint([headRing, brim, hat, body, yoke], 'head'); paint(limb.left.parts, 'left'); paint(limb.right.parts, 'right'); paint(legs, 'legs');
    const ease = Math.min(1, dt * 16); spine.rotation.z += ((m ? -m.lean * .4 : 0) - spine.rotation.z) * ease;
    for (const side of ['left', 'right']) { const v = m ? m[side] : [side === 'left' ? -.3 : .3, -1], want = Math.atan2(-v[0], v[1]) - spine.rotation.z, p = limb[side].p; p.rotation.z += Math.atan2(Math.sin(want - p.rotation.z), Math.cos(want - p.rotation.z)) * ease; }
    const total = m ? m.at - m.from : 8; bulbs.forEach((b, i) => { const k = i / 8 * total; b.material.color.set(m && k < left ? (left < 2 ? 0xff5f4a : 0xffd84a) : COL.off); });
    if (s.rage) write('HIDE BY THE SPEAKER!', '#ff5f4a'); else if (flash > .45 && s.last) write(perfect ? 'PERFECT!' : 'MISSED: ' + s.last.miss.map(p => ({ left: 'LEFT ARM', right: 'RIGHT ARM', head: 'HEAD', legs: 'LEGS' })[p]).join(', '), perfect ? '#c9e265' : '#ff5f4a'); else write(m ? m.name : 'GET READY', '#ffffff');
    // room
    cones.forEach(c => c.scale.setScalar(1 + thump * .12)); eq.forEach((e, i) => { const h = .15 + Math.abs(Math.sin(beat * 2.1 + i * 1.7)) * .5 * (.4 + thump); e.scale.y = h; e.position.y = .12 + h / 2; });
    mirror.rotation.y = now * .6; flecks.forEach((f, i) => { const a = now * .25 + i * 2.4, r = 1.5 + (i % 7) * .75; if (i % 3) { f.position.set(-1 + Math.cos(a) * r, .075, Math.sin(a) * r * .6); f.rotation.set(-Math.PI / 2, 0, a); } else { f.position.set(((i * 1.37 + now * .4) % 12) - 6, 1 + (i * .71) % 4.5, back + .04); f.rotation.set(0, 0, a); } });
    beams.forEach((b, i) => { b.rotation.z = Math.sin(now * .8 + i * 1.6) * .5; b.rotation.x = -.35 + Math.sin(now * .6 + i) * .2; }); strips.forEach((o, i) => { o.scale.y = .55 + .45 * Math.abs(Math.sin(beat * Math.PI / 2 + i)); });
    for (const [i, d] of [dj, ...crowd].entries()) { d.p.position.y = d.y + Math.abs(Math.sin((beat + i * .1) * Math.PI)) * .09; d.p.rotation.z = Math.sin(beat * Math.PI / 2 + i) * .06; d.arms.forEach(a => { a.rotation.z = -a.userData.k * (i === 0 && a.userData.k < 0 ? 2 : flash > .2 && perfect ? .3 : 1.9 + Math.sin(beat * Math.PI + i) * .5); a.rotation.x = i === 0 && a.userData.k < 0 ? .8 : 0; }); }
    // him in the suit
    const apart = fin > POKE + .75, hop = fin > POKE ? Math.sin(Math.min(1, (fin - POKE) / .75) * Math.PI) * .8 : 0, v = Math.hypot(s.vx, s.vz); stride += v * dt * 5;
    man.visible = !apart; kids.visible = apart; kids.position.set(s.x, 0, s.z); kids.children.forEach((k, i) => { k.position.y = Math.abs(Math.sin(now * 7 + i)) * .14; k.rotation.y = Math.sin(now * 3 + i * 2) * .6; });
    const bounce = fin === undefined ? Math.abs(Math.sin(beat * Math.PI)) * .05 : 0; man.position.set(s.x, .03 + hop, s.z); man.rotation.y = Math.max(-.5, Math.min(.5, s.vx * .16)); torso.position.y = .55 + bounce; torso.rotation.z = -s.lean * .34; head.rotation.z = s.lean * -.15;
    shoes.forEach((f, i) => { f.position.y = v > .3 ? Math.max(0, Math.sin(stride + i * Math.PI)) * .13 : Math.max(0, Math.sin(beat * Math.PI + i * Math.PI)) * .05; });
    for (const side of ['left', 'right']) { const h = s.hands[side]; arms[side].p.rotation.z = Math.atan2(-h.x, h.y) - torso.rotation.z; arms[side].p.scale.y = Math.max(.6, Math.hypot(h.x, h.y)); }
    // Thaddeus
    const mad = !!s.rage; spot.visible = mad && fin === undefined; if (mad) { spot.position.set(s.rage.spot.x, 1.5, s.rage.spot.z); spot.material.opacity = .3 + Math.sin(now * 8) * .14; }
    him.position.set(s.watcher.x, s.watcher.y + (mad ? Math.abs(Math.sin(now * 13)) * .07 : Math.abs(Math.sin(beat * Math.PI)) * .015), s.watcher.z); him.rotation.order = 'YXZ'; him.rotation.x = mad && fin === undefined ? .16 : 0; him.rotation.y = -s.watcher.yaw;
    him.position.y += mood(s.sus, mad, -Math.atan2(s.x - s.watcher.x, -(s.z - s.watcher.z)) + s.watcher.yaw, fin, dt, now);
    if (fin !== undefined) { const k = s.x > 0 ? -1 : 1; him.position.set(s.x + k * (fin < POKE ? 1.25 : 1.12), 0, s.z); him.rotation.y = k * Math.PI / 2; }
    // camera drifts after you, never far
    camX += (s.x * .45 - camX) * Math.min(1, dt * 3); camZ += (s.z * .3 - camZ) * Math.min(1, dt * 3); const wide = Math.max(1, 1.55 / (rect.w / rect.h));
    cam.position.set(camX, 3.15, 8.6 * wide + camZ); cam.lookAt(camX * .9, 1.95, -1.2); cam.aspect = rect.w / rect.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const y = innerHeight - rect.y - rect.h; renderer.shadowMap.needsUpdate = true; renderer.setViewport(rect.x, y, rect.w, rect.h); renderer.setScissor(rect.x, y, rect.w, rect.h); renderer.setClearColor(0x1a1730); renderer.render(scene, cam);
  }
  const at = new THREE.Vector3();
  function toScreen(rect, p) { at.set(p.x, p.y, p.z).project(cam); return { x: rect.x + (at.x + 1) / 2 * rect.w, y: rect.y + (1 - at.y) / 2 * rect.h }; }
  const handAt = side => { arms[side].h.getWorldPosition(at); return { x: at.x, y: at.y, z: at.z }; };
  return { render, toScreen, handAt };
}
