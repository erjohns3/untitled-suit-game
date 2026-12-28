import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../public/room.js';

test('one page can run a whole room by itself, on every level', () => {
  for (const level of ['office', 'roof', 'dance']) {
    const room = new Room(), got = [], me = room.join(1, t => got.push(JSON.parse(t)));
    const say = m => room.receive(me, JSON.stringify(m));
    say({ type: 'level', level }); say({ type: 'start' });
    assert.equal(room.game.phase, 'lobby', 'needs all four jobs first');
    say({ type: 'claimAll' }); say({ type: 'start' }); room.step();
    const last = got.at(-1);
    assert.equal(got[0].type, 'hello'); assert.equal(last.level, level); assert.equal(last.phase, 'play');
  }
});

test('players cannot take or steer each other\'s jobs, and leaving frees them', () => {
  const room = new Room(), a = room.join(1, () => {}), b = room.join(2, () => {});
  room.receive(a, '{"type":"claim","role":"legs"}'); room.receive(b, '{"type":"claim","role":"legs"}'); room.receive(b, 'nonsense');
  assert.equal(room.roles.legs, 1);
  let steered = 0; room.game.input = () => steered++;
  room.receive(b, '{"type":"input","role":"legs","d":{}}'); assert.equal(steered, 0);
  room.receive(a, '{"type":"input","role":"legs","d":{}}'); assert.equal(steered, 1);
  room.leave(a); assert.equal(room.roles.legs, null);
});
