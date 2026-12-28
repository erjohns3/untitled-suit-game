// Four robot players for the office. Each only uses controls a real player has.
import { ITEMS, STATIONS, LANES, REACH, nextTo, nearestLane } from '../public/office-world.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cl = v => Math.max(-1, Math.min(1, v));
const STAND = { paper: [[-7.66, 1, -Math.PI / 2], [-4.2, 5.27, Math.PI]], doughnuts: [[6.8, -5.32, 0], [6, 2.17, Math.PI]], coffee: [[4.4, -5.32, 0], [-6.5, -3.82, 0]] };
export function route(from, to) {
  const a = nearestLane(from), b = nearestLane({ x: to[0], z: to[1] }), came = { [a]: -1 }, q = [a];
  for (const n of q) for (const m of nextTo(n)) if (!(m in came)) { came[m] = n; q.push(m); }
  const path = []; for (let n = b; n !== -1; n = came[n]) path.unshift(LANES.at[n]); return [...path, to];
}
export function robot() {
  let key = '', path = [], settle = 0;
  return (s, q, dt) => {
    const out = { legs: { go: 0, strafe: 0 }, head: { yaw: 0, pitch: 0 }, left: { swing: 0, lift: 0 }, right: { swing: 0, lift: 0 } };
    const held = s.items.find(o => o.at === 'held'), item = held ?? s.items.find(o => o.at !== 'done'), d = item && ITEMS.find(i => i.id === item.id), job = !item && s.tasks.find(t => !t.done), st = job && STATIONS.find(t => t.id === job.id);
    const to = s.rage ? [s.rage.spot.x, s.rage.spot.z, s.yaw] : item ? STAND[item.id][held ? 1 : 0] : st ? [st.x, st.z, st.face] : [s.x, s.z, s.yaw];
    const k = s.rage ? 'run' : item ? item.id + !!held : job?.id; if (k !== key) { key = k; settle = 0; path = route(s, to); }
    const [tx, tz] = path[0], dist = Math.hypot(tx - s.x, tz - s.z), last = path.length === 1;
    if (!last && dist < .35) path.shift();
    if (dist > (last ? .05 : .2) && !settle) { const e = Math.atan2(tx - s.x, -(tz - s.z)) - s.yaw, v = last ? Math.min(1, dist * 1.5) : 1; out.legs = { go: Math.cos(e) * v, strafe: Math.sin(e) * v }; }
    const off = wrap(to[2] - s.yaw); if (Math.abs(off) > .03) out.head.yaw = cl(off * 3);
    if (last && dist <= .08 && Math.abs(off) < .06) settle += dt;
    const go = (side, a, y) => { const h = s.hands[side]; out[side] = { swing: cl((a - h.a) * 5), lift: cl((y - h.y) * 5) }; };
    for (const side of ['left', 'right']) {
      const sign = side === 'left' ? -1 : 1, m = s.marks.find(m => m.side === side);
      if (item) { const open = held ? settle > .8 : !(settle > .8); go(side, sign * (open ? .8 : Math.asin(d.w / 2 / REACH) * .9), held ? (settle ? .95 : 1.15) : item.y); }
      else if (s.at === 'type') go(side, sign * .3, m && job.up[side] ? .8 : 1.03);
      else if (m) go(side, m.a, m.y); else go(side, sign * .8, 1.05);
    }
    if (q && q.t < 6) out.answer = q.right;
    return out;
  };
}
