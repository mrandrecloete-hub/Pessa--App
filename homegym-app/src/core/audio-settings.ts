export interface AudioSettings {
  masterVolume: number; voiceVolume: number; musicVolume: number; effectsVolume: number;
  voiceEnabled: boolean; musicEnabled: boolean; soundEffectsEnabled: boolean; vibrationEnabled: boolean;
}
export const DEFAULT_AUDIO: AudioSettings = { masterVolume: 0.8, voiceVolume: 1, musicVolume: 0.5, effectsVolume: 0.9, voiceEnabled: true, musicEnabled: false, soundEffectsEnabled: true, vibrationEnabled: true };
/** Headroom so master 100% is still below clipping. The phone's system volume applies on top. */
export const SAFE_MASTER_CEILING = 0.9;
const NUM = ['masterVolume', 'voiceVolume', 'musicVolume', 'effectsVolume'] as const;
const BOOL = ['voiceEnabled', 'musicEnabled', 'soundEffectsEnabled', 'vibrationEnabled'] as const;
const clamp01 = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d; };
export function sanitizeAudio(s: Partial<Record<keyof AudioSettings, unknown>> | null | undefined): AudioSettings {
  const o = { ...DEFAULT_AUDIO } as Record<string, number | boolean>; const src = (s ?? {}) as Record<string, unknown>;
  for (const k of NUM) o[k] = clamp01(src[k], DEFAULT_AUDIO[k]);
  for (const k of BOOL) o[k] = typeof src[k] === 'boolean' ? (src[k] as boolean) : DEFAULT_AUDIO[k];
  return o as unknown as AudioSettings;
}
/** Effective output level of a bus, 0..1. Muted always returns 0. */
export function busLevel(s: AudioSettings, bus: 'voice' | 'music' | 'effects', muted: boolean, ducked = false): number {
  if (muted) return 0;
  const enabled = bus === 'voice' ? s.voiceEnabled : bus === 'music' ? s.musicEnabled : s.soundEffectsEnabled;
  if (!enabled) return 0;
  const own = bus === 'voice' ? s.voiceVolume : bus === 'music' ? s.musicVolume : s.effectsVolume;
  return Math.min(1, s.masterVolume * SAFE_MASTER_CEILING * own * (bus === 'music' && ducked ? 0.3 : 1));
}
