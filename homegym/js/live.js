(function () {
  var PLAN = [
    { name: 'Dumbbell Shoulder Press', seconds: 30, rest: 15, area: 'Shoulders', steps: ['Stand tall, dumbbells at shoulder height.', 'Press up without locking your elbows.', 'Lower under control.'], mod: 'Beginner: use light weights or no weights.', safety: 'Stop if you feel pain.' },
    { name: 'Bodyweight Squat', seconds: 30, rest: 15, area: 'Legs', steps: ['Feet shoulder width apart.', 'Sit back and down, chest up.', 'Drive through your heels to stand.'], mod: 'Beginner: squat to a chair.', safety: 'Keep knees in line with toes.' },
    { name: 'Plank Hold', seconds: 20, rest: 0, area: 'Core', steps: ['Forearms down, elbows under shoulders.', 'Body in one straight line.', 'Breathe steadily.'], mod: 'Beginner: knees down.', safety: 'Stop if your lower back hurts.' }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var audio = new HGAudio.Engine();
  var w = HGWorkout.create(PLAN, { countdown: 3 });
  var C = 2 * Math.PI * 104;
  window.__hg = { engine: w, audio: audio, plan: PLAN, render: render };

  function show(id) { ['vStart', 'vRun', 'vDone'].forEach(function (v) { $(v).classList.toggle('on', v === id); }); var e = $(id); e.classList.remove('enter'); void e.offsetWidth; e.classList.add('enter'); }
  function fmt(s) { s = Math.ceil(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /* history = real completed sessions only. Empty until the user finishes one. */
  function hist() { try { return JSON.parse(localStorage.getItem('hgp.history') || '[]'); } catch (e) { return []; } }
  function renderToday() {
    var h = hist(), el = $('today'), el2 = $('today2');
    if (!h.length) { el.innerHTML = '<div class="sm">No sessions recorded yet. Complete a workout to see your totals.</div>'; return; }
    var mins = Math.round(h.reduce(function (a, s) { return a + s.activeSeconds; }, 0) / 60), ex = h.reduce(function (a, s) { return a + s.completed; }, 0);
    el.innerHTML = '<div class="tiles"><div class="tile"><div class="k">Sessions</div><div class="v" id="tSess">' + h.length + '</div></div><div class="tile"><div class="k">Active min</div><div class="v" id="tMin">' + mins + '</div></div><div class="tile"><div class="k">Exercises</div><div class="v" id="tEx">' + ex + '</div></div></div>'; if (el2) el2.innerHTML = el.innerHTML;
  }

  /* ---- audio and visual sync: every workout event drives sound, voice and animation together ---- */
  w.on(function (e) {
    var s = w.state();
    switch (e.type) {
      case 'workout_start': audio.cue('ui'); audio.say('Get ready.'); $('cdo').classList.add('on'); show('vRun'); break;
      case 'countdown': audio.cue('countdown'); audio.vibrate(30); audio.say(String(e.n)); popCount(e.n); break;
      case 'exercise_start':
        $('cdo').classList.remove('on'); audio.cue('go'); audio.vibrate([60, 40, 60]);
        audio.say('Go. ' + e.exercise.name + '. ' + e.exercise.steps[0]); setExercise(); break;
      case 'countdown_end': audio.cue('tick'); if (e.n <= 3) audio.say(String(e.n), { rate: 1.1 }); break;
      case 'exercise_complete': audio.cue('exerciseDone'); audio.vibrate(80); flashProgress(); break;
      case 'rest_start': audio.cue('restStart'); audio.say('Rest. Next up, ' + e.next.name + '. Shake out your arms and breathe.'); setRest(e.next); break;
      case 'rest_ending': audio.cue('tick'); break;
      case 'rest_end': audio.cue('restEnd'); break;
      case 'paused': audio.cue('pause'); audio.stopSpeech(); $('pauseBtn').innerHTML = '<i class="i i-play"></i>'; break;
      case 'resumed': audio.cue('ui'); audio.say('Resuming.'); $('pauseBtn').innerHTML = '<i class="i i-pause"></i>'; break;
      case 'exercise_skipped': audio.cue('ui'); audio.say('Skipped.'); break;
      case 'workout_complete': complete(e); break;
      case 'cancelled': audio.stopSpeech(); audio.cue('pause'); show('vStart'); persist(); break;
    }
    render();
  });

  function popCount(n) { var el = $('cdn'); el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function setExercise() {
    var s = w.state(), x = s.exercise; $('stage').classList.remove('rest');
    $('exName').textContent = x.name; $('exMeta').textContent = x.area + ' . ' + (s.index + 1) + ' of ' + s.count;
    $('steps').innerHTML = x.steps.map(function (t) { return '<li>' + t + '</li>'; }).join('');
    $('mod').textContent = x.mod + ' ' + x.safety; $('lbl').textContent = 'WORK';
    $('repsBox').style.display = ''; $('recov').style.display = 'none';
  }
  function setRest(nx) {
    $('stage').classList.add('rest'); $('lbl').textContent = 'REST'; $('exName').textContent = 'Rest';
    $('exMeta').textContent = 'Next: ' + nx.name; $('recov').style.display = ''; $('recov').textContent = 'Recovery: slow breaths in through the nose, out through the mouth. Sip water if you need to.';
    $('steps').innerHTML = ''; $('mod').textContent = ''; $('repsBox').style.display = 'none';
  }
  function flashProgress() { var i = document.querySelectorAll('.segs i b')[w.state().index]; if (i) i.style.width = '100%'; }
  function complete(e) {
    audio.cue('workoutDone'); audio.vibrate([100, 60, 100, 60, 200]); audio.say('Workout complete. Well done.');
    var sm = w.summary(); persist(sm);
    $('sumList').innerHTML = '<div class="row sp"><span class="sm">Exercises completed</span><b>' + sm.completed + ' of ' + sm.totalExercises + '</b></div>' +
      '<div class="row sp mt1"><span class="sm">Active time</span><b>' + fmt(sm.activeSeconds) + '</b></div>' +
      '<div class="row sp mt1"><span class="sm">Reps you recorded</span><b>' + sm.repsRecorded + '</b></div>' +
      '<div class="row sp mt1"><span class="sm">Heart rate</span><b class="ph">Not measured (needs a wearable)</b></div>';
    setTimeout(function () { audio.cue('achievement'); }, 1500);
    var b = $('badge'); b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    show('vDone'); renderToday();
  }
  function persist(sm) { try { localStorage.removeItem('hgp.session'); if (sm && sm.status === 'COMPLETED') { var h = hist(); h.push(Object.assign({ at: Date.now() }, sm)); localStorage.setItem('hgp.history', JSON.stringify(h)); } } catch (e) { } }

  function render() {
    var s = w.state();
    $('segs').innerHTML = $('segs').innerHTML || PLAN.map(function () { return '<i><b></b></i>'; }).join('');
    var bs = document.querySelectorAll('.segs i b');
    PLAN.forEach(function (_, i) { var f = s.completed.indexOf(i) >= 0 ? 1 : (i === s.index && s.phase === 'WORK' ? s.phaseProgress : 0); if (s.skipped.indexOf(i) >= 0) f = 0; if (bs[i]) bs[i].style.width = (f * 100) + '%'; });
    if (s.phase === 'WORK' || s.phase === 'REST') {
      var t = $('big'), txt = fmt(s.remaining); if (t.textContent !== txt) { t.textContent = txt; t.classList.remove('tick'); void t.offsetWidth; t.classList.add('tick'); }
      $('pr').style.strokeDashoffset = C * (1 - s.phaseProgress);
    }
    $('reps').textContent = s.reps; $('pct').textContent = Math.round(s.overallProgress * 100) + '%';
    $('status').textContent = s.status.replace('_', ' ');
    $('orb').classList.toggle('speak', typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking);
    if (s.status === 'IN_PROGRESS' || s.status === 'PAUSED') try { localStorage.setItem('hgp.session', w.snapshot()); } catch (e) { }
  }

  function loop(ts) { w.update(ts); render(); requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { w.pause(); audio.suspend(); } else audio.resume(); });

  /* controls */
  $('startBtn').onclick = function () { audio.unlock(); w.start(); };
  $('pauseBtn').onclick = function () { audio.unlock(); w.state().status === 'PAUSED' ? w.resume() : w.pause(); };
  $('skipBtn').onclick = function () { w.skip(); };
  $('endBtn').onclick = function () { if (confirm('End this workout? Your progress so far is not saved as a completed session.')) w.cancel(); };
  $('plus').onclick = function () { w.recordReps(w.state().reps + 1); audio.cue('ui'); render(); };
  $('minus').onclick = function () { w.recordReps(w.state().reps - 1); audio.cue('ui'); render(); };
  $('again').onclick = function () { location.reload(); };
  $('muteBtn').onclick = function () { audio.unlock(); audio.setMuted(!audio.muted); $('muteBtn').setAttribute('aria-pressed', audio.muted); $('muteBtn').firstElementChild.className = 'i i-' + (audio.muted ? 'lock' : 'mic'); $('muteBtn').title = audio.muted ? 'Unmute' : 'Mute'; };
  $('setBtn').onclick = function () { $('sheet').classList.add('on'); };
  $('closeSheet').onclick = function () { $('sheet').classList.remove('on'); };
  ['masterVolume', 'voiceVolume', 'musicVolume', 'effectsVolume'].forEach(function (k) {
    var el = $(k); el.value = audio.settings[k]; $(k + 'V').textContent = Math.round(audio.settings[k] * 100);
    el.oninput = function () { audio.unlock(); var p = {}; p[k] = +el.value; audio.set(p); $(k + 'V').textContent = Math.round(+el.value * 100); };
    el.onchange = function () { if (k === 'voiceVolume') audio.say('Voice check.'); else audio.cue(k === 'effectsVolume' ? 'go' : 'ui'); };
  });
  ['voiceEnabled', 'musicEnabled', 'soundEffectsEnabled', 'vibrationEnabled'].forEach(function (k) {
    var b = $(k); b.setAttribute('aria-pressed', audio.settings[k]);
    b.onclick = function () { audio.unlock(); var p = {}; p[k] = !audio.settings[k]; audio.set(p); b.setAttribute('aria-pressed', audio.settings[k]); audio.cue('ui'); };
  });
  $('testSound').onclick = function () { audio.unlock(); audio.cue('go'); audio.say('Sound check. Can you hear me clearly?'); };

  /* resume a session interrupted by the app closing */
  try { var snap = localStorage.getItem('hgp.session'); if (snap) { w.restore(snap); $('resumeBox').style.display = ''; $('resumeBtn').onclick = function () { audio.unlock(); show('vRun'); var s = w.state(); s.phase === 'REST' ? setRest(s.next) : setExercise(); w.resume(); }; } } catch (e) { localStorage.removeItem('hgp.session'); }
  $('total').textContent = fmt(w.state().plannedTotal);
  renderToday(); render(); requestAnimationFrame(loop);
})();
