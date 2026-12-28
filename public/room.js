// One game room. The Node server runs these for online play; on a static site the page runs its own.
import { Game } from './sim.js';
import { Office } from './office.js';
import { Dance } from './dance.js';
import { ROLES } from './world.js';

export const TICK = 30;
const LEVELS = { office: Office, roof: Game, dance: Dance };

export class Room {
  constructor() { this.players = new Map(); this.roles = {}; this.peep = true; this.game = new Office(); }
  // `send` gets every message for this player as JSON text.
  join(id, send) {
    const me = { id, name: 'Kid', send };
    this.players.set(id, me); send(JSON.stringify({ type: 'hello', id })); this.roster();
    return me;
  }
  leave(me) {
    this.players.delete(me.id);
    for (const r of ROLES) if (this.roles[r] === me.id) this.free(r);
    this.roster();
  }
  free(role) { this.roles[role] = null; this.game.release(role); }
  toAll(m) { const t = JSON.stringify(m); for (const p of this.players.values()) p.send(t); }
  roster() {
    const roles = {};
    for (const r of ROLES) { const p = this.players.get(this.roles[r]); roles[r] = p ? { id: p.id, name: p.name } : null; }
    this.toAll({ type: 'room', roles, peep: this.peep, players: [...this.players.values()].map(p => ({ id: p.id, name: p.name })) });
  }
  receive(me, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.type === 'input') { if (ROLES.includes(m.role) && this.roles[m.role] === me.id) this.game.input(m.role, m.d); return; }
    const playing = this.game.phase === 'play';
    if (m.type === 'name') me.name = String(m.name ?? '').trim().slice(0, 14) || 'Kid';
    else if (m.type === 'claim' && ROLES.includes(m.role)) {
      if (this.roles[m.role] === me.id) this.free(m.role);
      else if (!this.roles[m.role]) this.roles[m.role] = me.id;
    } else if (m.type === 'claimAll') { for (const r of ROLES) this.roles[r] ||= me.id; }
    else if (m.type === 'level') { if (!playing && m.level !== this.game.level && Object.hasOwn(LEVELS, m.level)) this.game = new LEVELS[m.level](); }
    else if (m.type === 'peep') this.peep = !this.peep;
    else if (m.type === 'start') { if (!playing && ROLES.every(r => this.roles[r])) this.game.start(); }
    else return;
    this.roster();
  }
  step() { this.game.step(1 / TICK); this.toAll({ type: 'state', ...this.game.snapshot(), ev: this.game.takeEvents() }); }
}
