import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { Game } from './sim.js';
import { Office } from './office.js';
import { Dance } from './dance.js';
import { ROLES } from './public/world.js';

const PORT = Number(process.env.PORT) || 3000;
const TICK = 30, MAX_PLAYERS = 8;
const FILES = {
  '/': ['index.html', 'text/html'], '/client.js': ['client.js', 'text/javascript'],
  '/scene.js': ['scene.js', 'text/javascript'], '/world.js': ['world.js', 'text/javascript'],
  '/three.module.js': ['../node_modules/three/build/three.module.js', 'text/javascript'],
  '/three.core.js': ['../node_modules/three/build/three.core.js', 'text/javascript'],
  '/music.js': ['music.js', 'text/javascript'],
  '/office-world.js': ['office-world.js', 'text/javascript'], '/office-scene.js': ['office-scene.js', 'text/javascript'],
  '/dance-world.js': ['dance-world.js', 'text/javascript'], '/dance-scene.js': ['dance-scene.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
};

const server = http.createServer(async (req, res) => {
  const f = FILES[req.url.split('?')[0]];
  if (!f) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(new URL('./public/' + f[0], import.meta.url));
    res.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-cache' }).end(body);
  } catch { res.writeHead(500).end('Could not read file'); }
});

const LEVELS = { office: Office, roof: Game, dance: Dance };
const rooms = new Map();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const toAll = (room, m) => { const t = JSON.stringify(m); for (const p of room.players.values()) send(p.ws, t); };

function roster(room) {
  const roles = {};
  for (const r of ROLES) { const p = room.players.get(room.roles[r]); roles[r] = p ? { id: p.id, name: p.name } : null; }
  toAll(room, { type: 'room', roles, peep: room.peep, players: [...room.players.values()].map(p => ({ id: p.id, name: p.name })) });
}
function free(room, role) { room.roles[role] = null; room.game.release(role); }

let nextId = 1;
wss.on('connection', (ws, req) => {
  const code = (new URL(req.url, 'http://x').searchParams.get('room') || '').toUpperCase();
  if (!/^[A-Z0-9]{3,8}$/.test(code)) return ws.close(4000, 'Bad room code');
  let room = rooms.get(code);
  if (!room) rooms.set(code, room = { code, players: new Map(), roles: {}, peep: true, game: new Office() });
  if (room.players.size >= MAX_PLAYERS) return ws.close(4001, 'Room is full');
  const me = { id: nextId++, name: 'Kid', ws };
  room.players.set(me.id, me); ws.alive = true;
  send(ws, { type: 'hello', id: me.id }); roster(room);

  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.type === 'input') { if (ROLES.includes(m.role) && room.roles[m.role] === me.id) room.game.input(m.role, m.d); return; }
    if (m.type === 'name') me.name = String(m.name ?? '').trim().slice(0, 14) || 'Kid';
    else if (m.type === 'claim' && ROLES.includes(m.role)) {
      if (room.roles[m.role] === me.id) free(room, m.role);
      else if (!room.roles[m.role]) room.roles[m.role] = me.id;
    } else if (m.type === 'claimAll') { for (const r of ROLES) room.roles[r] ||= me.id; }
    else if (m.type === 'level') { if (room.game.phase !== 'play' && m.level !== room.game.level && Object.hasOwn(LEVELS, m.level)) room.game = new LEVELS[m.level](); }
    else if (m.type === 'peep') room.peep = !room.peep;
    else if (m.type === 'start') { if (room.game.phase !== 'play' && ROLES.every(r => room.roles[r])) room.game.start(); }
    else return;
    roster(room);
  });
  ws.on('close', () => {
    room.players.delete(me.id);
    for (const r of ROLES) if (room.roles[r] === me.id) free(room, r);
    if (room.players.size) roster(room); else rooms.delete(code);
  });
});

setInterval(() => {
  for (const room of rooms.values()) {
    room.game.step(1 / TICK);
    toAll(room, { type: 'state', ...room.game.snapshot(), ev: room.game.takeEvents() });
  }
}, 1000 / TICK);
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
}, 20000);

server.listen(PORT, () => {
  console.log(`Play on this computer:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const n of list)
    if (n.family === 'IPv4' && !n.internal) console.log(`Same Wi-Fi:             http://${n.address}:${PORT}`);
});
