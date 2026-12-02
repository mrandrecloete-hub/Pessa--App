// node homegym/tests/engine_t.js
const assert = require('assert'); const W = require('../js/workout-engine.js'); const A = require('../js/audio-engine.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const PLAN = [{ name: 'A', seconds: 10, rest: 5 }, { name: 'B', seconds: 10, rest: 5 }, { name: 'C', seconds: 10, rest: 0 }];
const run = (w, secs) => { for (let i = 0; i < secs * 10; i++) w.advance(.1); };
const rec = w => { const ev = []; w.on(e => ev.push(e.type + (e.n ? ':' + e.n : ''))); return ev; };

t('settings clamp and default', () => {
  const s = A.sanitize({ masterVolume: 5, voiceVolume: -1, musicVolume: 'x', voiceEnabled: 'yes' });
  assert.strictEqual(s.masterVolume, 1); assert.strictEqual(s.voiceVolume, 0); assert.strictEqual(s.musicVolume, A.DEFAULTS.musicVolume);
  assert.strictEqual(s.voiceEnabled, true); assert.ok(A.SAFE_MASTER_CEILING < 1);
});
t('full workout event order', () => {
  const w = W.create(PLAN), ev = rec(w); w.start(); run(w, 3 + 10 + 5 + 10 + 5 + 10 + 1);
  const seq = ev.filter(e => !e.startsWith('tick'));
  assert.deepStrictEqual(seq, ['workout_start', 'countdown:3', 'countdown:2', 'countdown:1', 'exercise_start', 'countdown_end:3', 'countdown_end:2', 'countdown_end:1', 'exercise_complete',
    'rest_start', 'rest_ending:3', 'rest_ending:2', 'rest_ending:1', 'rest_end', 'exercise_start', 'countdown_end:3', 'countdown_end:2', 'countdown_end:1', 'exercise_complete',
    'rest_start', 'rest_ending:3', 'rest_ending:2', 'rest_ending:1', 'rest_end', 'exercise_start', 'countdown_end:3', 'countdown_end:2', 'countdown_end:1', 'exercise_complete', 'workout_complete']);
  assert.strictEqual(w.state().status, 'COMPLETED'); assert.strictEqual(w.summary().completed, 3);
});
t('pause stops time, resume continues', () => {
  const w = W.create(PLAN); w.start(); run(w, 5); const r = w.state().remaining; w.pause(); run(w, 20);
  assert.strictEqual(w.state().remaining, r); assert.strictEqual(w.state().status, 'PAUSED'); w.resume(); run(w, 1); assert.ok(w.state().remaining < r);
});
t('skip and cancel', () => {
  const w = W.create(PLAN); w.start(); run(w, 4); w.skip(); assert.deepStrictEqual(w.state().skipped, [0]); assert.strictEqual(w.state().index, 1);
  w.cancel(); assert.strictEqual(w.state().status, 'CANCELLED'); w.advance(50); assert.strictEqual(w.state().status, 'CANCELLED');
});
t('reps are only what the user records', () => {
  const w = W.create(PLAN); w.start(); run(w, 4); assert.strictEqual(w.summary().repsRecorded, 0); w.recordReps(12); w.recordReps(-5 + 17);
  assert.strictEqual(w.summary().repsRecorded, 12);
});
t('active seconds count work only', () => {
  const w = W.create(PLAN); w.start(); run(w, 3 + 10 + 5 + 10 + 5 + 10 + 1); assert.strictEqual(w.summary().activeSeconds, 30);
});
t('snapshot restore resumes paused', () => {
  const w = W.create(PLAN); w.start(); run(w, 8); const s = w.snapshot(), idx = w.state().index, rem = w.state().remaining;
  const w2 = W.create(PLAN); w2.restore(s); assert.strictEqual(w2.state().status, 'PAUSED'); assert.strictEqual(w2.state().index, idx); assert.ok(Math.abs(w2.state().remaining - rem) < 1e-9);
});
t('large time jump cannot skip events', () => {
  const w = W.create(PLAN), ev = rec(w); w.start(); w.advance(200); assert.ok(ev.includes('exercise_complete') && ev.includes('workout_complete'));
  assert.strictEqual(ev.filter(e => e === 'exercise_complete').length, 3);
});
t('overall progress monotonic, ends at 1', () => {
  const w = W.create(PLAN); w.start(); let p = 0; for (let i = 0; i < 500; i++) { w.advance(.1); const q = w.state().overallProgress; assert.ok(q >= p); p = q; } assert.strictEqual(p, 1);
});
console.log(n + ' passed');
