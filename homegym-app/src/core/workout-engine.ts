/** Workout state machine. Pure logic, no UI or audio: time is injected so it is fully testable.
 * Statuses: NOT_STARTED, IN_PROGRESS, PAUSED, COMPLETED, CANCELLED. Phases: COUNTDOWN, WORK, REST. */
export type WorkoutStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
export type Phase = 'COUNTDOWN' | 'WORK' | 'REST';
export interface PlanExercise { id: string; name: string; area: string; seconds: number; rest: number; steps: string[]; modification: string; safety: string }
export interface Summary { completed: number; skipped: number; totalExercises: number; activeSeconds: number; repsRecorded: number; repsByExercise: Record<number, number>; status: WorkoutStatus }
export interface WorkoutEvent { type: string; index: number; phase: Phase | null; n?: number; remaining?: number; exercise?: PlanExercise; next?: PlanExercise; seconds?: number; summary?: Summary }
export interface WorkoutView {
  status: WorkoutStatus; phase: Phase | null; index: number; count: number; remaining: number; phaseTotal: number; phaseProgress: number;
  overallProgress: number; exercise: PlanExercise | null; next: PlanExercise | null; reps: number; completed: number[]; skipped: number[]; plannedTotal: number;
}
interface Internal { status: WorkoutStatus; phase: Phase | null; idx: number; left: number; total: number; planned: number; done: number[]; skipped: number[]; reps: Record<number, number>; workMs: number }
const EPS = 1e-9;

export function createWorkout(plan: PlanExercise[], opts: { countdown?: number } = {}) {
  const cd = opts.countdown ?? 3;
  let st: Internal = { status: 'NOT_STARTED', phase: null, idx: 0, left: 0, total: 0, planned: 0, done: [], skipped: [], reps: {}, workMs: 0 };
  let subs: ((e: WorkoutEvent) => void)[] = [];
  let lastWhole: number | null = null;
  let lastNow: number | null = null;
  const plannedTotal = plan.reduce((a, e, i) => a + e.seconds + (i < plan.length - 1 ? e.rest : 0), 0);

  const emit = (type: string, extra: Partial<WorkoutEvent> = {}) => { const e: WorkoutEvent = { type, index: st.idx, phase: st.phase, ...extra }; subs.forEach((f) => f(e)); };
  function summary(): Summary {
    const repsTotal = Object.values(st.reps).reduce((a, b) => a + b, 0);
    return { completed: st.done.length, skipped: st.skipped.length, totalExercises: plan.length, activeSeconds: Math.round(st.workMs / 1000), repsRecorded: repsTotal, repsByExercise: { ...st.reps }, status: st.status };
  }
  function announce() {
    const w = Math.ceil(st.left - EPS);
    if (w !== lastWhole && w > 0) {
      lastWhole = w; emit('tick', { remaining: w });
      if (st.phase === 'COUNTDOWN') emit('countdown', { n: w });
      if (st.phase === 'WORK' && w <= 3) emit('countdown_end', { n: w });
      if (st.phase === 'REST' && w <= 3) emit('rest_ending', { n: w });
    }
  }
  function enter(phase: Phase, secs: number) { st.phase = phase; st.left = secs; st.total = secs; lastWhole = null; announce(); }
  function beginWork() { enter('WORK', plan[st.idx].seconds); emit('exercise_start', { exercise: plan[st.idx] }); }
  function finish() { st.status = 'COMPLETED'; st.phase = null; st.left = 0; emit('workout_complete', { summary: summary() }); }
  function afterWork() {
    st.done.push(st.idx); emit('exercise_complete', { exercise: plan[st.idx] });
    if (st.idx >= plan.length - 1) return finish();
    const r = plan[st.idx].rest;
    if (r > 0) { enter('REST', r); emit('rest_start', { seconds: r, next: plan[st.idx + 1] }); } else { st.idx++; beginWork(); }
  }
  function endPhase() {
    if (st.phase === 'COUNTDOWN') beginWork();
    else if (st.phase === 'WORK') afterWork();
    else if (st.phase === 'REST') { st.idx++; emit('rest_end'); beginWork(); }
  }

  const api = {
    on(f: (e: WorkoutEvent) => void) { subs.push(f); return () => { subs = subs.filter((x) => x !== f); }; },
    start() { if (st.status !== 'NOT_STARTED') return; st.status = 'IN_PROGRESS'; emit('workout_start'); enter('COUNTDOWN', cd); if (cd === 0) endPhase(); },
    pause() { if (st.status === 'IN_PROGRESS') { st.status = 'PAUSED'; lastNow = null; emit('paused'); } },
    resume() { if (st.status === 'PAUSED') { st.status = 'IN_PROGRESS'; lastNow = null; emit('resumed'); } },
    cancel() { if (st.status === 'IN_PROGRESS' || st.status === 'PAUSED') { st.status = 'CANCELLED'; emit('cancelled', { summary: summary() }); } },
    skip() {
      if (st.status !== 'IN_PROGRESS' || st.phase === 'COUNTDOWN' || st.phase === null) return;
      if (st.phase === 'WORK') {
        st.skipped.push(st.idx); emit('exercise_skipped', { exercise: plan[st.idx] });
        if (st.idx >= plan.length - 1) finish(); else { st.idx++; beginWork(); }
      } else { st.idx++; emit('rest_end'); beginWork(); }
    },
    /** Advance by dt seconds of running time. Loops across phases so a long frame never skips an event. */
    advance(dt: number) {
      if (st.status !== 'IN_PROGRESS') return;
      while (dt > EPS && st.status === 'IN_PROGRESS') {
        const take = Math.min(dt, st.left); st.left -= take; dt -= take;
        if (st.phase !== 'COUNTDOWN') st.planned += take;
        if (st.phase === 'WORK') st.workMs += take * 1000;
        if (st.left <= EPS) { st.left = 0; endPhase(); } else announce();
      }
    },
    /** Real-clock helper. A gap above maxStep (app was frozen) is capped, so time never jumps silently. */
    update(nowMs: number, maxStep = 5) {
      if (lastNow != null && st.status === 'IN_PROGRESS') api.advance(Math.min((nowMs - lastNow) / 1000, maxStep));
      lastNow = nowMs;
    },
    recordReps(n: number) { if (st.phase === 'WORK' || st.phase === 'REST') st.reps[st.idx] = Math.max(0, Math.min(999, Math.trunc(n))); },
    state(): WorkoutView {
      return { status: st.status, phase: st.phase, index: st.idx, count: plan.length, remaining: st.left, phaseTotal: st.total,
        phaseProgress: st.total ? 1 - st.left / st.total : 0, overallProgress: plannedTotal ? Math.min(1, st.planned / plannedTotal) : 0,
        exercise: plan[st.idx] ?? null, next: plan[st.idx + 1] ?? null, reps: st.reps[st.idx] ?? 0, completed: [...st.done], skipped: [...st.skipped], plannedTotal };
    },
    summary,
    snapshot(): string { return JSON.stringify({ v: 1, st }); },
    restore(json: string) {
      const o = JSON.parse(json); if (o.v !== 1) throw new Error('bad snapshot');
      st = o.st as Internal; if (st.status === 'IN_PROGRESS') st.status = 'PAUSED'; lastNow = null; lastWhole = null;
    },
  };
  return api;
}
export type WorkoutEngine = ReturnType<typeof createWorkout>;
