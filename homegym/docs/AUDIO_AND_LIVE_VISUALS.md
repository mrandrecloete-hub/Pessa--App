# HomeGym Pro audio and live visuals

Web build in `homegym/` (`live.html`, `js/audio-engine.js`, `js/workout-engine.js`, `css/live.css`).

## Verified here (Chromium, automated)
- `node homegym/tests/engine_t.js`: 9 state machine checks (event order, pause, skip, cancel, restore, no skipped events on time jumps).
- `node homegym/tests/live_t.js`: 19 browser checks. All 10 cues render offline with no NaN, peak at or below 1.0 and measured loudness. Audio cues and visual state change together. Volumes apply to separate buses. Mute, persistence, interruption resume, hidden-tab pause.
- Screenshots in `shots/live/`.

## NOT verified (needs real devices)
- Android and iOS playback, Bluetooth routing, phone calls and alarms interrupting audio, lock screen and background audio, haptics strength, speech voice quality (it uses the device's own voices), battery and frame rate.
- Web audio cannot hold OS audio focus or play with the screen locked. The native app needs expo-av (`staysActiveInBackground`, `interruptionModeIOS/Android`, `playsInSilentModeIOS`) or a native audio session. Treat this web engine as the reference for cues, buses and sync, not as the final mobile audio layer.

## Honest limits
- Cues are synthesised tones. "Professionally mastered" voice narration and licensed music need recorded assets; the voice here is the device text to speech and the beat is a synthesised placeholder.
- Master volume is capped at 0.9 and a limiter is on the output. The phone's system volume still applies.
- Reps are entered by the user. Heart rate and calories are not measured, and the screen says so. Nothing live is estimated or invented.

## Device test checklist
1. Start a workout, lock the screen: confirm behaviour matches your intended policy.
2. Play over Bluetooth earbuds, unplug and replug.
3. Receive a call mid rest: audio pauses, workout pauses, resume works.
4. Silent switch on iOS, Do Not Disturb on Android.
5. Slider changes are heard immediately and independently.
6. 30 minute session: no drift in timers, no memory growth.
