#!/usr/bin/env python3
"""Generates the bundled sound cues as 16-bit mono 44.1 kHz WAV (same recipes as the web build).
Run: python3 tools/make_cues.py   Output: assets/audio/*.wav
Every cue is faded in and out, peak normalised to -2 dBFS, so there is no click, hiss or clipping."""
import math, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'audio')

def note(buf, t, f, dur, kind='sine', vol=1.0, glide=None):
    n0, n = int(t * SR), int(dur * SR); ph = 0.0
    for i in range(n):
        if n0 + i >= len(buf): break
        x = i / SR
        fr = f * ((glide / f) ** (x / dur)) if glide else f
        ph += 2 * math.pi * fr / SR
        s = math.sin(ph) if kind == 'sine' else (2 / math.pi * math.asin(math.sin(ph)) if kind == 'triangle' else (1.0 if math.sin(ph) >= 0 else -1.0))
        a = min(1.0, x / 0.006)                       # 6 ms attack
        r = (0.0001 / 1) ** (x / dur)                  # exponential release to -80 dB
        buf[n0 + i] += s * vol * a * r

def chord(buf, t, f, dur, vol):
    note(buf, t, f, dur, 'sine', vol); note(buf, t, f * 2, dur * .7, 'triangle', vol * .25)

def cue(name, secs, fn):
    buf = [0.0] * int(secs * SR); fn(buf)
    peak = max(abs(x) for x in buf) or 1; g = 10 ** (-2 / 20) / peak       # -2 dBFS
    fade = int(.004 * SR)
    for i in range(fade): buf[i] *= i / fade; buf[-1 - i] *= i / fade
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x * g)) * 32767)) for x in buf))

cue('ui', .12, lambda b: note(b, 0, 1400, .035, 'sine', .6))
cue('tick', .2, lambda b: note(b, 0, 880, .09, 'sine', 1))
cue('countdown', .3, lambda b: chord(b, 0, 660, .16, 1))
cue('go', .8, lambda b: (chord(b, 0, 880, .18, .9), chord(b, .12, 1320, .38, 1)))
cue('restStart', 1.0, lambda b: (chord(b, 0, 784, .22, .9), chord(b, .18, 523, .45, .9)))
cue('restEnd', .7, lambda b: [chord(b, i * .13, 988, .09, .9) for i in range(3)])
cue('exerciseDone', .9, lambda b: (chord(b, 0, 660, .2, .9), chord(b, .1, 830, .4, .9)))
cue('workoutDone', 2.2, lambda b: [chord(b, i * .16, f, 1 if i == 3 else .35, .9) for i, f in enumerate([523.25, 659.25, 783.99, 1046.5])])
cue('achievement', 1.5, lambda b: [note(b, i * .08, f, .5, 'triangle', .8) for i, f in enumerate([784, 988, 1175, 1568, 1976])])
cue('pause', .3, lambda b: note(b, 0, 520, .12, 'sine', 1, 380))

def beat(b):                                     # 4 bars at 100 bpm, loops seamlessly
    spb = 60 / 100 / 2
    for s in range(32):
        t = s * spb
        if s % 4 == 0: note(b, t, 120, .22, 'sine', 1, 45)
        if s % 2 == 1: note(b, t, 7000, .03, 'square', .07)
        if s % 8 == 6: note(b, t, 110, .3, 'triangle', .3)
cue('beat', 32 * 60 / 100 / 2, beat)
print('cues written')
