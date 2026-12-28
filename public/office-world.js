// First-person office level, in metres. x is right, z is towards the camera on the plan, y is up.
// Facing 0 looks along -z; positive angles turn right.
export const ROOM = { x: 9, z: 6.5, h: 3 };
export const TABLES = [ // x, z = centre; w, d = size; h = top height
  { id: 'supplies', x: -8.5, z: 1, w: .9, d: 2.2, h: .75 },
  { id: 'his desk', x: -6.5, z: -4.6, w: 1.6, d: .8, h: .75 },
  { id: 'counter', x: 5.5, z: -6.1, w: 5, d: .8, h: .85 },
  { id: 'meeting', x: 6, z: 3.2, w: 2.8, d: 1.3, h: .75 },
  { id: 'printer', x: -4.2, z: 6.05, w: 1.4, d: .8, h: .75 },
  { id: 'copier', x: -6.4, z: 6, w: 1.3, d: .9, h: .9 },
  { id: 'your desk', x: 1.6, z: .5, w: 2.2, d: .75, h: .75 },
  { id: 'cubicle', x: -1.6, z: .5, w: 2.2, d: .75, h: .75 },
  { id: 'cubicle', x: 1.6, z: -.5, w: 2.2, d: .75, h: .75 },
  { id: 'cubicle', x: -1.6, z: -.5, w: 2.2, d: .75, h: .75 },
];
export const WALLS = [ // things in the way that you cannot put anything on
  { id: 'panel', x: 0, z: 0, w: 6.5, d: .08, h: 1.25 },
  ...[-3.22, 0, 3.22].map(x => ({ id: 'panel', x, z: 0, w: .08, d: 3.2, h: 1.25 })),
  { id: 'sofa', x: .9, z: 6, w: 2.4, d: .85, h: .45 }, { id: 'fridge', x: 8.55, z: -6, w: .8, d: .8, h: 1.9 }, { id: 'arcade', x: 3.1, z: 6.05, w: .75, d: .8, h: 1.75 },
];
export const ITEMS = [
  { id: 'paper', name: 'Printer paper', to: 'Printer', w: .36, h: .24, home: { x: -8.35, z: 1 }, goal: { x: -4.2, z: 5.95 }, color: '#ff9a50' },
  { id: 'doughnuts', name: 'Doughnuts', to: 'Meeting table', w: .34, h: .14, home: { x: 6.8, z: -6.02 }, goal: { x: 6, z: 2.88 }, color: '#ff8fb4' },
  { id: 'coffee', name: 'Coffee', to: 'Thaddeus’s desk', w: .16, h: .2, home: { x: 4.4, z: -6.02 }, goal: { x: -6.5, z: -4.5 }, color: '#8fd0ff', uneven: .27 },
];
// Jobs done standing still, with both arms. Stand on the mark, face the job.
export const STATIONS = [
  { id: 'type', name: 'Type the report', how: 'Raise both hands, then the hand that lights up hits the key', x: 1.6, z: 1.28, face: 0, pitch: -.62, need: 12 },
  { id: 'copy', name: 'Copy your homework', how: 'One arm holds the lid up while the other presses the lit button', x: -6.4, z: 5.15, face: Math.PI, pitch: -.4, need: 6 },
  { id: 'chart', name: 'Draw the sales chart', how: 'Each hand follows its own dot, both at once', x: -1.5, z: -5.6, face: 0, pitch: -.2, need: 6 },
];
export const HIDE = [{ x: 8.1, z: 5.6 }, { x: -8.2, z: 5.5 }, { x: -8.2, z: -5.5 }]; // beside the plants
// Clear walkways. Thaddeus keeps to these until he loses his temper.
export const LANES = {
  at: [[-5, -3], [0, -3], [4, -3], [4, 0], [3.9, 4.9], [0, 3.6], [-4.8, 3.2], [-5.3, 0], [6.5, -4.6], [7.8, 0], [-6.8, 4.4], [1.6, 2.6], [-8, -3.2]],
  links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [2, 8], [3, 9], [8, 9], [6, 10], [5, 11], [0, 12], [7, 12]],
};
export const nextTo = n => LANES.links.filter(l => l.includes(n)).map(([a, b]) => (a === n ? b : a));
export const nearestLane = p => LANES.at.reduce((m, [x, z], i) => { const d = Math.hypot(x - p.x, z - p.z); return d < m.d ? { i, d } : m; }, { d: 1e9 }).i;
export const EYE = 1.62, SHOULDER = 1.32, REACH = .75, BODY_R = .35;
export const BLOCKS = [...TABLES, ...WALLS];
const inside = (t, x, z, pad = 0) => Math.abs(x - t.x) <= t.w / 2 + pad && Math.abs(z - t.z) <= t.d / 2 + pad;
export const tableAt = (x, z) => TABLES.find(t => inside(t, x, z));
export const blockAt = (x, z) => BLOCKS.filter(t => inside(t, x, z)).sort((a, b) => b.h - a.h)[0];
export const free = (x, z, pad) => Math.abs(x) < ROOM.x - pad && Math.abs(z) < ROOM.z - pad && !BLOCKS.some(t => inside(t, x, z, pad));
export const ahead = (s, a, r) => ({ x: s.x + Math.sin(s.yaw + a) * r, z: s.z - Math.cos(s.yaw + a) * r });
export const hand = (s, side) => ({ ...ahead(s, s.hands[side].a, REACH), y: s.hands[side].y });
