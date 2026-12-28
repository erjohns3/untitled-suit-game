// Level layout and body measurements, shared by server and browser.
// World units, x to the right, height measured UP from the ground.
export const ROLES = ['head', 'left', 'right', 'legs'];
export const W = {
  width: 1500,
  pile: { x: 240, h: 45 },
  ladderX: 880,
  eave: { x: 900, h: 240 },
  ridge: { x: 1230 },
  slope: 0.35,
  slots: [985, 1065, 1145],
  minX: 60,
  maxGroundX: 895,
};
export const BODY = { hip: 70, shoulder: 130, head: 178, reach: 118 };
// Where Thaddeus cannot find you: behind the bush, or behind the chimney if you are up top.
export const HIDE = { bush: { x: 85, h: 0 }, chimney: { x: 1205, h: 0 } };
export const roofH = x => W.eave.h + (Math.min(x, 2 * W.ridge.x - x) - W.eave.x) * W.slope;
// Point `up` units along the (tilted) body from the feet.
export const bodyPt = (s, up) => ({ x: s.x + up * Math.sin(s.th), h: s.h + up * Math.cos(s.th) });
export const handPt = (s, side) => {
  const p = bodyPt(s, BODY.shoulder), o = s.hands[side];
  return { x: p.x + o.x, h: p.h + o.h };
};
HIDE.chimney.h = roofH(HIDE.chimney.x);
