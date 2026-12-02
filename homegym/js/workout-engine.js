/* HomeGym Pro workout state machine. Pure logic, no DOM or audio. Time is injected, so it is testable.
 * Statuses: NOT_STARTED, IN_PROGRESS, PAUSED, COMPLETED, CANCELLED. Phases: COUNTDOWN, WORK, REST. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HGWorkout = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function create(plan, opts) {
    opts = opts || {};
    var cdSecs = opts.countdown == null ? 3 : opts.countdown;
    var st = { status: 'NOT_STARTED', phase: null, idx: 0, left: 0, total: 0, planned: 0, done: [], skipped: [], reps: {}, workMs: 0 };
    var subs = [], lastWhole = null, lastNow = null;
    var plannedTotal = plan.reduce(function (a, e, i) { return a + e.seconds + (i < plan.length - 1 ? (e.rest || 0) : 0); }, 0);

    function emit(type, data) { var e = Object.assign({ type: type, index: st.idx, phase: st.phase }, data || {}); subs.forEach(function (f) { f(e); }); }
    function announce() {
      var w = Math.ceil(st.left - 1e-9);
      if (w !== lastWhole && w > 0) {
        lastWhole = w; emit('tick', { remaining: w });
        if (st.phase === 'COUNTDOWN') emit('countdown', { n: w });
        if (st.phase === 'WORK' && w <= 3) emit('countdown_end', { n: w });
        if (st.phase === 'REST' && w <= 3) emit('rest_ending', { n: w });
      }
    }
    function enter(phase, secs) { st.phase = phase; st.left = secs; st.total = secs; lastWhole = null; announce(); }
    function beginWork() { enter('WORK', plan[st.idx].seconds); emit('exercise_start', { exercise: plan[st.idx] }); }
    function finish() { st.status = 'COMPLETED'; st.phase = null; st.left = 0; emit('workout_complete', summary()); }
    function afterWork() {
      st.done.push(st.idx); emit('exercise_complete', { exercise: plan[st.idx] }); next(true);
    }
    function next(viaRest) {
      if (st.idx >= plan.length - 1) return finish();
      var r = plan[st.idx].rest || 0;
      if (viaRest && r > 0) { enter('REST', r); emit('rest_start', { seconds: r, next: plan[st.idx + 1] }); }
      else { st.idx++; beginWork(); }
    }
    function endPhase() {
      if (st.phase === 'COUNTDOWN') beginWork();
      else if (st.phase === 'WORK') afterWork();
      else if (st.phase === 'REST') { st.idx++; emit('rest_end', {}); beginWork(); }
    }
    function summary() {
      var repsTotal = 0, k; for (k in st.reps) repsTotal += st.reps[k];
      return { completed: st.done.length, skipped: st.skipped.length, totalExercises: plan.length, activeSeconds: Math.round(st.workMs / 1000), repsRecorded: repsTotal, repsByExercise: Object.assign({}, st.reps), status: st.status };
    }
    var api = {
      on: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
      start: function () { if (st.status !== 'NOT_STARTED') return; st.status = 'IN_PROGRESS'; emit('workout_start', {}); enter('COUNTDOWN', cdSecs); if (cdSecs === 0) endPhase(); },
      pause: function () { if (st.status === 'IN_PROGRESS') { st.status = 'PAUSED'; lastNow = null; emit('paused'); } },
      resume: function () { if (st.status === 'PAUSED') { st.status = 'IN_PROGRESS'; lastNow = null; emit('resumed'); } },
      cancel: function () { if (st.status === 'IN_PROGRESS' || st.status === 'PAUSED') { st.status = 'CANCELLED'; emit('cancelled', summary()); } },
      skip: function () {
        if (st.status !== 'IN_PROGRESS' || st.phase === 'COUNTDOWN') return;
        if (st.phase === 'WORK') { st.skipped.push(st.idx); emit('exercise_skipped', { exercise: plan[st.idx] }); if (st.idx >= plan.length - 1) finish(); else { st.idx++; beginWork(); } }
        else { st.idx++; emit('rest_end', {}); beginWork(); }
      },
      /* advance by dt seconds of running time (the caller supplies real elapsed time) */
      advance: function (dt) {
        if (st.status !== 'IN_PROGRESS') return;
        while (dt > 1e-9 && st.status === 'IN_PROGRESS') {
          var take = Math.min(dt, st.left); st.left -= take; dt -= take;
          if (st.phase !== 'COUNTDOWN') st.planned += take;
          if (st.phase === 'WORK') st.workMs += take * 1000;
          if (st.left <= 1e-9) { st.left = 0; endPhase(); } else announce();
        }
      },
      /* convenience for a real clock; ignores time spent paused or in a hidden tab beyond maxStep */
      update: function (nowMs, maxStep) {
        if (lastNow != null && st.status === 'IN_PROGRESS') api.advance(Math.min((nowMs - lastNow) / 1000, maxStep || 5));
        lastNow = nowMs;
      },
      recordReps: function (n) { if (st.phase === 'WORK' || st.phase === 'REST') { st.reps[st.idx] = Math.max(0, Math.min(999, n | 0)); } },
      state: function () {
        return { status: st.status, phase: st.phase, index: st.idx, count: plan.length, remaining: st.left, phaseTotal: st.total,
          phaseProgress: st.total ? 1 - st.left / st.total : 0, overallProgress: plannedTotal ? Math.min(1, st.planned / plannedTotal) : 0,
          exercise: plan[st.idx] || null, next: plan[st.idx + 1] || null, reps: st.reps[st.idx] || 0, completed: st.done.slice(), skipped: st.skipped.slice(), plannedTotal: plannedTotal };
      },
      summary: summary,
      snapshot: function () { return JSON.stringify({ st: st, v: 1 }); },
      restore: function (json) { var o = JSON.parse(json); if (o.v !== 1) throw new Error('bad snapshot'); st = o.st; if (st.status === 'IN_PROGRESS') st.status = 'PAUSED'; lastNow = null; lastWhole = null; }
    };
    return api;
  }
  return { create: create };
});
