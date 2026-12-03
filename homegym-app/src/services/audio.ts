/** Native audio service: bundled WAV cues (expo-audio), device speech (expo-speech), haptics (expo-haptics).
 * Reads volumes from the store so the four buses stay independent. */
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { busLevel } from '@/core/audio-settings';
import { audioSource } from '@/media';
import { useApp } from '@/store/app-store';

const SOURCES = {
  ui: require('../../assets/audio/ui.wav'), tick: require('../../assets/audio/tick.wav'), countdown: require('../../assets/audio/countdown.wav'),
  go: require('../../assets/audio/go.wav'), restStart: require('../../assets/audio/restStart.wav'), restEnd: require('../../assets/audio/restEnd.wav'),
  exerciseDone: require('../../assets/audio/exerciseDone.wav'), workoutDone: require('../../assets/audio/workoutDone.wav'),
  achievement: require('../../assets/audio/achievement.wav'), pause: require('../../assets/audio/pause.wav'),
} as const;
export type Cue = keyof typeof SOURCES;
const BEAT = require('../../assets/audio/beat.wav');

const players: Partial<Record<Cue, AudioPlayer>> = {};
let beat: AudioPlayer | null = null;
let speaking = 0;
let ready = false;
export const cueLog: string[] = []; // lets tests and diagnostics confirm what was triggered

const S = () => useApp.getState();

export async function initAudio() {
  if (ready) return; ready = true;
  try {
    // duckOthers: the user's own music lowers while we speak. playsInSilentMode: workout cues still play with the iOS silent switch on.
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' });
  } catch { /* audio mode is best effort; cues still play */ }
}
function player(cue: Cue) { return (players[cue] ??= createAudioPlayer(SOURCES[cue])); }

export function playCue(cue: Cue) {
  cueLog.push(cue);
  const { audio, muted } = S(); const v = busLevel(audio, 'effects', muted);
  if (v <= 0) return;
  try { const p = player(cue); p.volume = v; p.seekTo(0); p.play(); } catch { /* never let sound crash a workout */ }
}
export function say(text: string, opts: { interrupt?: boolean } = {}) {
  cueLog.push('say:' + text);
  const { audio, muted } = S(); const v = busLevel(audio, 'voice', muted);
  if (v <= 0) return;
  if (opts.interrupt !== false) Speech.stop();
  Speech.speak(text, { language: 'en-GB', volume: v, rate: 1.0,
    onStart: () => { speaking++; applyMusic(); }, onDone: () => { speaking = Math.max(0, speaking - 1); applyMusic(); }, onStopped: () => { speaking = 0; applyMusic(); }, onError: () => { speaking = 0; applyMusic(); } });
}
export function stopSpeech() { try { Speech.stop(); } catch { /* ignore */ } stopRecorded(); speaking = 0; }

// ---- recorded Power Coach clips (assets/media/audio). Falls back to device speech when a clip is missing or fails. ----
const voicePlayers: Record<string, AudioPlayer> = {};
let voiceNow: AudioPlayer | null = null;
function endRecorded() { if (voiceNow) { voiceNow = null; speaking = Math.max(0, speaking - 1); applyMusic(); } }
function stopRecorded() { if (voiceNow) { try { voiceNow.pause(); } catch { /* ignore */ } voiceNow = null; } }
/** True while a recorded clip is playing, so optional lines can wait instead of cutting in. */
export function isVoiceBusy() { return voiceNow != null; }
/** Play a recorded clip by registry id; say `fallbackText` with the device voice when the clip does not exist or cannot play.
 * Returns which path was used. */
export function playVoice(id: string | null, fallbackText: string, opts: { interrupt?: boolean } = {}): 'recorded' | 'device' | 'silent' {
  const src = id ? audioSource(id) : null;
  if (!id || src == null) { say(fallbackText, opts); return 'device'; }
  const { audio, muted } = S(); const v = busLevel(audio, 'voice', muted);
  cueLog.push('voice:' + id);
  if (v <= 0) return 'silent';
  try {
    if (opts.interrupt !== false) { Speech.stop(); if (voiceNow) { stopRecorded(); speaking = Math.max(0, speaking - 1); } }
    const p = (voicePlayers[id] ??= (() => { const np = createAudioPlayer(src); np.addListener('playbackStatusUpdate', (st) => { if (st.didJustFinish && voiceNow === np) endRecorded(); }); return np; })());
    voiceNow = p; speaking++; applyMusic();
    p.volume = v; p.seekTo(0); p.play();
    return 'recorded';
  } catch { voiceNow = null; speaking = 0; say(fallbackText, opts); return 'device'; }
}
export function vibrate(kind: 'light' | 'success' | 'heavy' = 'light') {
  const { audio, muted } = S(); if (!audio.vibrationEnabled || muted) return;
  try { if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); else Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light); } catch { /* ignore */ }
}
function applyMusic() { if (!beat) return; const { audio, muted } = S(); beat.volume = busLevel(audio, 'music', muted, speaking > 0); }
export function startMusic() {
  const { audio, muted } = S(); if (!audio.musicEnabled || muted) return;
  try { beat ??= createAudioPlayer(BEAT); beat.loop = true; applyMusic(); beat.play(); } catch { /* ignore */ }
}
export function stopMusic() { try { beat?.pause(); } catch { /* ignore */ } }
/** Call when volumes or toggles change so a playing beat follows them. */
export function refreshLevels() { const { audio, muted } = S(); if (!audio.musicEnabled || muted) stopMusic(); applyMusic(); }
export function silenceAll() { stopSpeech(); stopMusic(); }
