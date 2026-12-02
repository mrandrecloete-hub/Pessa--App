/* HomeGym Pro audio engine (web build).
 * Synthesised cues (no sample files, so no hiss or encoding noise), spoken narration via the
 * platform speech engine, four independent buses, a limiter, ducking, interruption recovery.
 * Honest limits: web audio cannot hold audio focus or play with the screen locked; a native
 * build must use expo-av / AVAudioSession for that. Music here is a synthesised beat, not a licensed track. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HGAudio = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DEFAULTS = { masterVolume: 0.8, voiceVolume: 1, musicVolume: 0.5, effectsVolume: 0.9,
    voiceEnabled: true, musicEnabled: false, soundEffectsEnabled: true, vibrationEnabled: true };
  var NUM = ['masterVolume', 'voiceVolume', 'musicVolume', 'effectsVolume'];
  var BOOL = ['voiceEnabled', 'musicEnabled', 'soundEffectsEnabled', 'vibrationEnabled'];
  var SAFE_MASTER_CEILING = 0.9; // headroom; the device system volume still has the final say

  function clamp01(v, d) { v = Number(v); return isFinite(v) ? Math.min(1, Math.max(0, v)) : d; }
  function sanitize(s) {
    var o = {}, k, i; s = s || {};
    for (i = 0; i < NUM.length; i++) { k = NUM[i]; o[k] = clamp01(s[k], DEFAULTS[k]); }
    for (i = 0; i < BOOL.length; i++) { k = BOOL[i]; o[k] = typeof s[k] === 'boolean' ? s[k] : DEFAULTS[k]; }
    return o;
  }

  /* ---- cue recipes: (ctx, dest, t0) -> duration in seconds ---- */
  function note(ctx, dest, t, f, dur, type, vol, glideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);            // click-free attack
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);      // click-free release
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  function chord(ctx, dest, t, f, dur, vol) { note(ctx, dest, t, f, dur, 'sine', vol); note(ctx, dest, t, f * 2, dur * .7, 'triangle', vol * .25); }
  var CUES = {
    ui:           function (c, d, t) { note(c, d, t, 1400, .035, 'sine', .25); return .06; },
    tick:         function (c, d, t) { note(c, d, t, 880, .09, 'sine', .95); return .12; },
    countdown:    function (c, d, t) { chord(c, d, t, 660, .16, .6); return .2; },
    go:           function (c, d, t) { chord(c, d, t, 880, .18, .65); chord(c, d, t + .12, 1320, .38, .7); return .55; },
    restStart:    function (c, d, t) { chord(c, d, t, 784, .22, .55); chord(c, d, t + .18, 523, .45, .55); return .7; },
    restEnd:      function (c, d, t) { for (var i = 0; i < 3; i++) chord(c, d, t + i * .13, 988, .09, .55); return .5; },
    exerciseDone: function (c, d, t) { chord(c, d, t, 660, .2, .6); chord(c, d, t + .1, 830, .4, .6); return .6; },
    workoutDone:  function (c, d, t) { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { chord(c, d, t + i * .16, f, i === 3 ? 1 : .35, .6); }); return 1.7; },
    achievement:  function (c, d, t) { [784, 988, 1175, 1568, 1976].forEach(function (f, i) { note(c, d, t + i * .08, f, .5, 'triangle', .45); }); return 1.1; },
    pause:        function (c, d, t) { note(c, d, t, 520, .12, 'sine', .8, 380); return .2; }
  };

  /* ---- offline render, used by the test suite to measure peak and loudness ---- */
  function renderCue(name, sampleRate) {
    sampleRate = sampleRate || 44100;
    var len = Math.ceil(sampleRate * 2.2);
    var oc = new OfflineAudioContext(1, len, sampleRate);
    var comp = oc.createDynamicsCompressor(); comp.connect(oc.destination);
    var dur = CUES[name](oc, comp, 0.02);
    return oc.startRendering().then(function (buf) {
      var d = buf.getChannelData(0), peak = 0, sum = 0, n = 0, i, end = Math.min(d.length, Math.floor((dur + .06) * sampleRate)); /* loudness measured over the cue itself, not trailing silence */
      for (i = 0; i < d.length; i++) { var a = Math.abs(d[i]); if (a !== a) return { nan: true }; if (a > peak) peak = a; if (i < end) { sum += d[i] * d[i]; n++; } }
      return { name: name, peak: peak, rms: Math.sqrt(sum / n), duration: dur, nan: false };
    });
  }

  function Engine(opts) {
    opts = opts || {};
    this.storageKey = opts.storageKey || 'hgp.audio';
    this.settings = sanitize(opts.settings || this._load());
    this.log = [];            // cue log, lets tests and the UI verify audio/visual sync
    this.muted = false;
    this.ctx = null; this._music = null; this._speaking = 0;
  }
  Engine.prototype._load = function () { try { return JSON.parse(localStorage.getItem(this.storageKey) || '{}'); } catch (e) { return {}; } };
  Engine.prototype._save = function () { try { localStorage.setItem(this.storageKey, JSON.stringify(this.settings)); } catch (e) { } };
  Engine.prototype.set = function (patch) {
    this.settings = sanitize(Object.assign({}, this.settings, patch)); this._save(); this._apply();
    if (this.settings.musicEnabled && !this._music && this.ctx) this.startMusic();
    if (!this.settings.musicEnabled && this._music) this.stopMusic();
    return this.settings;
  };
  Engine.prototype.setMuted = function (m) { this.muted = !!m; if (m) this.stopSpeech(); this._apply(); };

  /* Must be called from a user gesture (browser and iOS rule). Safe to call repeatedly. */
  Engine.prototype.unlock = function () {
    var self = this, AC = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
    if (!AC) return false;
    if (!this.ctx) {
      this.ctx = new AC({ latencyHint: 'interactive' });
      var c = this.ctx;
      this.master = c.createGain(); this.fx = c.createGain(); this.musicBus = c.createGain(); this.voiceBus = c.createGain();
      this.limiter = c.createDynamicsCompressor();
      this.limiter.threshold.value = -6; this.limiter.knee.value = 6; this.limiter.ratio.value = 12; this.limiter.attack.value = .003; this.limiter.release.value = .15;
      this.fx.connect(this.master); this.musicBus.connect(this.master); this.master.connect(this.limiter); this.limiter.connect(c.destination);
      c.onstatechange = function () { self._state = c.state; };   // 'interrupted' (iOS) or 'suspended': recovered on next gesture
      this._apply();
    }
    if (this.ctx.state !== 'running' && this.ctx.resume) this.ctx.resume();
    if (this.settings.musicEnabled && !this._music) this.startMusic();
    return true;
  };
  Engine.prototype._apply = function () {
    if (!this.ctx) return; var s = this.settings, t = this.ctx.currentTime, m = this.muted ? 0 : 1;
    function ramp(g, v) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, .04); } // smooth, no zipper noise
    ramp(this.master, s.masterVolume * SAFE_MASTER_CEILING * m);
    ramp(this.fx, s.soundEffectsEnabled ? s.effectsVolume : 0);
    ramp(this.musicBus, s.musicEnabled ? s.musicVolume * (this._speaking > 0 ? .3 : 1) : 0);
  };
  Engine.prototype.cue = function (name) {
    this.log.push({ cue: name, t: Date.now() });
    if (!CUES[name]) return;
    if (this.ctx && this.settings.soundEffectsEnabled && !this.muted) CUES[name](this.ctx, this.fx, this.ctx.currentTime + .005);
  };
  Engine.prototype.vibrate = function (pattern) {
    if (this.settings.vibrationEnabled && !this.muted && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern || 40);
  };
  Engine.prototype.say = function (text, o) {
    o = o || {}; this.log.push({ say: text, t: Date.now() });
    if (!this.settings.voiceEnabled || this.muted || typeof speechSynthesis === 'undefined') return;
    var self = this, u = new SpeechSynthesisUtterance(text);
    u.volume = Math.min(1, this.settings.voiceVolume * this.settings.masterVolume * SAFE_MASTER_CEILING); u.rate = o.rate || 1; u.pitch = 1; u.lang = 'en-GB';
    try { var v = speechSynthesis.getVoices().filter(function (x) { return /^en/i.test(x.lang); })[0]; if (v) u.voice = v; } catch (e) { }
    if (o.interrupt !== false) speechSynthesis.cancel();      // newest instruction wins; keeps countdown on time
    u.onstart = function () { self._speaking++; self._apply(); };                         // duck music under the voice
    u.onend = u.onerror = function () { self._speaking = Math.max(0, self._speaking - 1); self._apply(); };
    speechSynthesis.speak(u);
  };
  Engine.prototype.stopSpeech = function () { try { speechSynthesis.cancel(); } catch (e) { } this._speaking = 0; };

  /* Synthesised 100 bpm kick/hat loop. A stand-in for licensed motivational tracks. */
  Engine.prototype.startMusic = function () {
    if (!this.ctx || this._music) return; var self = this, c = this.ctx, step = 0, spb = 60 / 100 / 2, next = c.currentTime + .1;
    this._music = setInterval(function () {
      while (next < c.currentTime + .25) {
        if (step % 4 === 0) note(c, self.musicBus, next, 120, .22, 'sine', .9, 45);
        if (step % 2 === 1) note(c, self.musicBus, next, 7000, .03, 'square', .06);
        if (step % 8 === 6) note(c, self.musicBus, next, 110, .3, 'triangle', .25);
        next += spb; step++;
      }
    }, 80);
  };
  Engine.prototype.stopMusic = function () { clearInterval(this._music); this._music = null; };
  Engine.prototype.suspend = function () { this.stopSpeech(); if (this.ctx && this.ctx.suspend) this.ctx.suspend(); };
  Engine.prototype.resume = function () { if (this.ctx && this.ctx.resume) this.ctx.resume(); };

  return { Engine: Engine, DEFAULTS: DEFAULTS, sanitize: sanitize, CUES: CUES, renderCue: renderCue, SAFE_MASTER_CEILING: SAFE_MASTER_CEILING };
});
