// Serves the page and runs rooms for online play. The game itself also works without this, as a static site.
import http from 'node:http';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { Room, TICK } from './public/room.js';

const PORT = Number(process.env.PORT) || 3000, MAX_PLAYERS = 8;
const THREE = ['three.module.js', 'three.core.js'];
const FILES = new Set(['index.html', 'style.css', 'client.js', 'room.js', 'sim.js', 'office.js', 'dance.js', 'music.js', 'world.js', 'scene.js',
  'office-world.js', 'office-scene.js', 'dance-world.js', 'dance-scene.js', ...THREE]);
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript' };

const server = http.createServer(async (req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!FILES.has(name)) { res.writeHead(404).end('Not found'); return; }
  try {
    let body = await readFile(new URL((THREE.includes(name) ? './node_modules/three/build/' : './public/') + name, import.meta.url));
    if (name === 'index.html') body = String(body).replace('<html ', '<html data-online '); // tells the page a server is here
    res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] + '; charset=utf-8', 'cache-control': 'no-cache' }).end(body);
  } catch { res.writeHead(500).end('Could not read file'); }
});

const rooms = new Map();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
let nextId = 1;
wss.on('connection', (ws, req) => {
  const code = (new URL(req.url, 'http://x').searchParams.get('room') || '').toUpperCase();
  if (!/^[A-Z0-9]{3,8}$/.test(code)) return ws.close(4000, 'Bad room code');
  let room = rooms.get(code);
  if (!room) rooms.set(code, room = new Room());
  if (room.players.size >= MAX_PLAYERS) return ws.close(4001, 'Room is full');
  ws.alive = true;
  const me = room.join(nextId++, text => { if (ws.readyState === 1) ws.send(text); });
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', raw => room.receive(me, raw));
  ws.on('close', () => { room.leave(me); if (!room.players.size) rooms.delete(code); });
});

setInterval(() => { for (const room of rooms.values()) room.step(); }, 1000 / TICK);
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
}, 20000);

server.listen(PORT, () => {
  console.log(`Play on this computer:  http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const n of list)
    if (n.family === 'IPv4' && !n.internal) console.log(`Same Wi-Fi:             http://${n.address}:${PORT}`);
});
