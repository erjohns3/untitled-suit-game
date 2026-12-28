import test from 'node:test';
import assert from 'node:assert/strict';
import { nextSection, swell, tempo } from '../public/music.js';
test('the drop means Thaddeus is suspicious, and nothing else', () => {
  let now = 0; const hear = sus => (now = nextSection(now, sus));
  assert.deepEqual([0, 5, 12, 17, 18, 60, 15, 9, 5, 0].map(hear), [0, 0, 1, 1, 2, 2, 2, 2, 0, 0]);
});
test('the drop gets louder and brighter all the way into the red', () => {
  const v = [6, 20, 40, 60, 90].map(swell); for (let i = 1; i < v.length; i++) { assert.ok(v[i].gain > v[i - 1].gain); assert.ok(v[i].tone >= v[i - 1].tone); }
});
test('the music speeds up with suspicion', () => { assert.equal(tempo(0), 140); assert.ok(tempo(50) > tempo(20)); assert.equal(tempo(100), 185); });
