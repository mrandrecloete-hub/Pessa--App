// node homegym/tests/live_t.js  (Chromium via playwright)
const { chromium } = require('playwright'); const assert = require('assert'); const path = require('path'); const fs = require('fs');
const URL = 'file://' + path.resolve(__dirname, '../live.html'); const shots = path.resolve(__dirname, '../shots/live'); fs.mkdirSync(shots, { recursive: true });
let n = 0; const ok = m => { n++; console.log('ok', m); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL);

  // 1. every cue renders clean, loud enough, never clipping
  const cues = await p.evaluate(async () => { const out = []; for (const k of Object.keys(HGAudio.CUES)) out.push(await HGAudio.renderCue(k)); return out; });
  for (const c of cues) { assert.ok(!c.nan, c.name + ' NaN'); const floor = ['ui'].includes(c.name) ? .08 : .3; assert.ok(c.peak > floor && c.peak <= 1, c.name + ' peak ' + c.peak); assert.ok(c.rms > (c.name === 'ui' ? .008 : .04), c.name + ' rms ' + c.rms); }
  ok('all ' + cues.length + ' cues render: ' + cues.map(c => c.name + ' pk' + c.peak.toFixed(2)).join(', '));

  // 2. empty state is honest
  assert.ok((await p.textContent('#today')).includes('No sessions recorded yet')); ok('empty state, no fabricated totals');
  await p.screenshot({ path: shots + '/1-start.png' });

  // 3. start -> countdown overlay + cues in sync
  await p.click('#startBtn');
  assert.ok(await p.isVisible('#cdo')); assert.strictEqual(await p.textContent('#cdn'), '3');
  let log = await p.evaluate(() => __hg.audio.log.map(l => l.cue || 'say:' + l.say)); assert.ok(log.includes('ui') && log.includes('countdown') && log.includes('say:3'));
  await p.screenshot({ path: shots + '/2-countdown.png' }); ok('countdown overlay shows 3 with start cue and voice');
  await p.evaluate(() => { __hg.engine.advance(1); }); assert.strictEqual(await p.textContent('#cdn'), '2');
  await p.evaluate(() => { __hg.engine.advance(2); });
  assert.ok(!(await p.isVisible('#cdo'))); assert.strictEqual(await p.textContent('#exName'), 'Dumbbell Shoulder Press');
  log = await p.evaluate(() => __hg.audio.log.map(l => l.cue || 'say:' + l.say)); assert.ok(log.includes('go')); ok('exercise start: overlay gone, name shown, go cue');

  // 4. live timer + ring reflect engine state
  await p.evaluate(() => { __hg.engine.advance(10.4); __hg.render(); });
  const t = await p.textContent('#big'), off = await p.getAttribute('#pr', 'style');
  assert.strictEqual(t, '0:20'); assert.ok(/stroke-dashoffset/.test(off)); ok('timer 0:20 after 10s, ring offset set');
  await p.click('#plus'); await p.click('#plus'); await p.click('#plus'); assert.strictEqual(await p.textContent('#reps'), '3');
  assert.strictEqual(await p.evaluate(() => document.body.scrollTop + document.documentElement.scrollTop), 0, 'app shell scrolled'); await p.screenshot({ path: shots + '/3-work.png' });

  // 5. pause freezes
  await p.click('#pauseBtn'); const a = await p.evaluate(() => __hg.engine.state().remaining); await p.waitForTimeout(600);
  assert.strictEqual(await p.evaluate(() => __hg.engine.state().remaining), a); assert.strictEqual(await p.textContent('#status'), 'PAUSED'); ok('pause freezes the clock');
  // reload mid-session -> resume offered
  await p.reload(); assert.ok(await p.isVisible('#resumeBox')); await p.click('#resumeBtn'); assert.ok(await p.isVisible('#vRun')); ok('interrupted session offered for resume and restored');
  assert.strictEqual(await p.textContent('#reps'), '3'); ok('recorded reps survived the interruption');

  // 6. finish work -> exercise complete cue, rest visuals
  await p.evaluate(() => { __hg.engine.advance(19.7); }); await p.waitForTimeout(50);
  assert.strictEqual(await p.textContent('#lbl'), 'REST'); assert.ok(await p.evaluate(() => document.getElementById('stage').classList.contains('rest')));
  log = await p.evaluate(() => __hg.audio.log.map(l => l.cue || 'say:' + l.say));
  const i1 = log.indexOf('exerciseDone'), i2 = log.indexOf('restStart'); assert.ok(i1 >= 0 && i2 > i1); ok('exerciseDone then restStart, rest timer styling applied');
  assert.ok((await p.textContent('#recov')).includes('Recovery')); await p.screenshot({ path: shots + '/4-rest.png' });

  // 7. run to the end
  await p.evaluate(() => { __hg.engine.advance(15); __hg.engine.skip(); __hg.engine.advance(100); });
  await p.waitForTimeout(100); assert.ok(await p.isVisible('#vDone')); log = await p.evaluate(() => __hg.audio.log.map(l => l.cue || ''));
  assert.ok(log.includes('workoutDone')); ok('workout complete: done view and completion cue');
  await p.waitForTimeout(1700); log = await p.evaluate(() => __hg.audio.log.map(l => l.cue || '')); assert.ok(log.includes('achievement')); ok('achievement cue after completion');
  const sum = await p.textContent('#sumList'); assert.ok(sum.includes('Not measured')); assert.ok(sum.includes('Reps you recorded'));
  const h = await p.evaluate(() => JSON.parse(localStorage.getItem('hgp.history'))); assert.strictEqual(h.length, 1); assert.strictEqual(h[0].repsRecorded, 3); assert.strictEqual(h[0].skipped, 1);
  assert.strictEqual(await p.textContent('#tSess'), '1'); ok('history holds only real data (reps 3, 1 skipped); totals updated; heart rate not fabricated');
  await p.screenshot({ path: shots + '/5-done.png' });

  // 8. settings: independence, persistence, mute, safety ceiling
  await p.reload(); await p.click('#setBtn'); await p.click('#testSound');
  await p.evaluate(() => { const set = (k, v) => { const e = document.getElementById(k); e.value = v; e.dispatchEvent(new Event('input')); }; set('masterVolume', .5); set('voiceVolume', .2); set('musicVolume', .7); set('effectsVolume', 1); });
  const s = await p.evaluate(() => __hg.audio.settings); assert.deepStrictEqual([s.masterVolume, s.voiceVolume, s.musicVolume, s.effectsVolume], [.5, .2, .7, 1]);
  await p.waitForTimeout(400);
  const g = await p.evaluate(() => ({ m: __hg.audio.master.gain.value, f: __hg.audio.fx.gain.value, mu: __hg.audio.musicBus.gain.value }));
  assert.ok(Math.abs(g.m - .45) < .02 && Math.abs(g.f - 1) < .02 && g.mu < .01); ok('independent volumes applied to buses (master .45 after safety ceiling; music off)');
  await p.click('#soundEffectsEnabled'); await p.waitForTimeout(300); assert.ok((await p.evaluate(() => __hg.audio.fx.gain.value)) < .01); ok('effects toggle silences only effects bus');
  await p.click('#musicEnabled'); await p.waitForTimeout(300); assert.ok((await p.evaluate(() => __hg.audio.musicBus.gain.value)) > .5); await p.click('#musicEnabled'); ok('music toggle opens music bus');
  await p.screenshot({ path: shots + '/6-settings.png' }); await p.click('#closeSheet');
  await p.click('#muteBtn'); await p.waitForTimeout(300); assert.ok((await p.evaluate(() => __hg.audio.master.gain.value)) < .01); await p.click('#muteBtn'); ok('mute silences master and restores');
  await p.reload(); assert.strictEqual(await p.evaluate(() => __hg.audio.settings.voiceVolume), .2); ok('settings persist across reload');

  // 9. hidden tab pauses an active workout
  await p.click('#startBtn'); await p.evaluate(() => { __hg.engine.advance(4); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.strictEqual(await p.evaluate(() => __hg.engine.state().status), 'PAUSED'); ok('backgrounding pauses the workout (no silent drift)');

  assert.deepStrictEqual(errs, [], 'console errors: ' + errs.join('|')); ok('no page or console errors');
  await b.close(); console.log(n + ' browser checks passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
