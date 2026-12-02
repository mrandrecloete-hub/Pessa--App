import { createWorkout, PlanExercise } from '../workout-engine';
const ex = (id: string, seconds: number, rest: number): PlanExercise => ({ id, name: id, area: 'x', seconds, rest, steps: ['a'], modification: '', safety: '' });
const PLAN = [ex('A', 10, 5), ex('B', 10, 5), ex('C', 10, 0)];
const run = (w: ReturnType<typeof createWorkout>, secs: number) => { for (let i = 0; i < secs * 10; i++) w.advance(0.1); };
const rec = (w: ReturnType<typeof createWorkout>) => { const ev: string[] = []; w.on((e) => ev.push(e.type + (e.n ? ':' + e.n : ''))); return ev; };

test('full workout emits events in order', () => {
  const w = createWorkout(PLAN), ev = rec(w); w.start(); run(w, 3 + 10 + 5 + 10 + 5 + 10 + 1);
  const seq = ev.filter((e) => !e.startsWith('tick'));
  const work = ['exercise_start', 'countdown_end:3', 'countdown_end:2', 'countdown_end:1', 'exercise_complete'];
  const rest = ['rest_start', 'rest_ending:3', 'rest_ending:2', 'rest_ending:1', 'rest_end'];
  expect(seq).toEqual(['workout_start', 'countdown:3', 'countdown:2', 'countdown:1', ...work, ...rest, ...work, ...rest, ...work, 'workout_complete']);
  expect(w.state().status).toBe('COMPLETED'); expect(w.summary().completed).toBe(3);
});
test('pause freezes the clock and resume continues', () => {
  const w = createWorkout(PLAN); w.start(); run(w, 5); const r = w.state().remaining; w.pause(); run(w, 20);
  expect(w.state().remaining).toBe(r); expect(w.state().status).toBe('PAUSED'); w.resume(); run(w, 1); expect(w.state().remaining).toBeLessThan(r);
});
test('skip and cancel', () => {
  const w = createWorkout(PLAN); w.start(); run(w, 4); w.skip(); expect(w.state().skipped).toEqual([0]); expect(w.state().index).toBe(1);
  w.cancel(); expect(w.state().status).toBe('CANCELLED'); w.advance(50); expect(w.state().status).toBe('CANCELLED');
});
test('skip is ignored during the countdown', () => { const w = createWorkout(PLAN); w.start(); w.skip(); expect(w.state().phase).toBe('COUNTDOWN'); expect(w.state().skipped).toEqual([]); });
test('reps are only what the user records', () => {
  const w = createWorkout(PLAN); w.start(); run(w, 4); expect(w.summary().repsRecorded).toBe(0); w.recordReps(12); w.recordReps(-3); expect(w.summary().repsRecorded).toBe(0); w.recordReps(12); expect(w.summary().repsRecorded).toBe(12);
});
test('active seconds count work only', () => { const w = createWorkout(PLAN); w.start(); run(w, 3 + 10 + 5 + 10 + 5 + 10 + 1); expect(w.summary().activeSeconds).toBe(30); });
test('snapshot restore comes back paused at the same point', () => {
  const w = createWorkout(PLAN); w.start(); run(w, 8); const s = w.snapshot(), idx = w.state().index, rem = w.state().remaining;
  const w2 = createWorkout(PLAN); w2.restore(s); expect(w2.state().status).toBe('PAUSED'); expect(w2.state().index).toBe(idx); expect(w2.state().remaining).toBeCloseTo(rem, 9);
});
test('a long time jump cannot skip events', () => {
  const w = createWorkout(PLAN), ev = rec(w); w.start(); w.advance(200);
  expect(ev.filter((e) => e === 'exercise_complete')).toHaveLength(3); expect(ev).toContain('workout_complete');
});
test('update caps a frozen gap so time never jumps silently', () => {
  const w = createWorkout(PLAN); w.start(); w.update(0); w.update(60000, 5); // 60 s gap, capped to 5 s: 3 s countdown + 2 s of exercise A
  expect(w.state().phase).toBe('WORK'); expect(w.state().index).toBe(0); expect(w.state().remaining).toBeCloseTo(8, 6);
});
test('overall progress is monotonic and ends at 1', () => {
  const w = createWorkout(PLAN); w.start(); let p = 0; for (let i = 0; i < 500; i++) { w.advance(0.1); const q = w.state().overallProgress; expect(q).toBeGreaterThanOrEqual(p); p = q; } expect(p).toBe(1);
});
test('bad snapshot is rejected', () => { const w = createWorkout(PLAN); expect(() => w.restore('{"v":9}')).toThrow(); });
