// The disco, in metres. x is screen right, z comes towards the camera, y is up. "Left" means screen left.
export const ROOM = { x: 6.5, back: -5, front: 3.6 };
export const FLOOR = { x: 3, z: 2 };                         // lit tiles run -x..x and -z..z, one metre each
export const BLOCKS = [{ x: 0, z: -4.2, w: 3, d: .9, h: 1.05 }, { x: -3.7, z: -4.2, w: 1.3, d: 1, h: 2.2 }, { x: 3.7, z: -4.2, w: 1.3, d: 1, h: 2.2 }]; // DJ booth, speakers
export const HIDE = [{ x: -5.5, z: -4 }, { x: 5.5, z: -4 }]; // tucked in beside a speaker
export const BODY_R = .35, SHOULDER = { x: .26, y: 1.38 }, ARM = .72;
const U = [0, 1], D = [0, -1], L = [-1, 0], R = [1, 0], UL = [-.7, .7], UR = [.7, .7], DL = [-.7, -.7], DR = [.7, -.7];
export const MOVES = [ // name, left arm, right arm, lean
  ['THE POINT', DL, UR, 0], ['OTHER POINT', UL, DR, 0], ['THE Y', UL, UR, 0], ['TEA TRAY', L, R, 0], ['RAISE THE ROOF', U, U, 0],
  ['AEROPLANE', UL, DR, 1], ['LANDING', DL, UR, -1], ['ROBOT', L, U, 0], ['TOBOR', U, R, 0], ['BIG LEAN', L, R, -1], ['BIGGER LEAN', L, R, 1],
  ['WAVE LEFT', UL, U, -1], ['WAVE RIGHT', U, UR, 1], ['PENGUIN', DL, DR, 0], ['TRAFFIC COP', U, DR, 1], ['LOST KEYS', D, U, -1],
];
export const ROUNDS = [{ name: 'Warm up', beats: 8 }, { name: 'Get down', beats: 6 }, { name: 'Lose control', beats: 4 }], PER_ROUND = 8;
