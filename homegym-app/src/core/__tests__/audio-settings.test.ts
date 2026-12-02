import { busLevel, DEFAULT_AUDIO, SAFE_MASTER_CEILING, sanitizeAudio } from '../audio-settings';
test('sanitize clamps and falls back', () => {
  const s = sanitizeAudio({ masterVolume: 5, voiceVolume: -1, musicVolume: 'x', voiceEnabled: 'yes' });
  expect(s.masterVolume).toBe(1); expect(s.voiceVolume).toBe(0); expect(s.musicVolume).toBe(DEFAULT_AUDIO.musicVolume); expect(s.voiceEnabled).toBe(true);
  expect(sanitizeAudio(null)).toEqual(DEFAULT_AUDIO); expect(sanitizeAudio({ masterVolume: NaN }).masterVolume).toBe(DEFAULT_AUDIO.masterVolume);
});
test('buses are independent', () => {
  const s = { ...DEFAULT_AUDIO, masterVolume: 1, voiceVolume: 0.2, effectsVolume: 1, musicVolume: 0.7, musicEnabled: true };
  expect(busLevel(s, 'voice', false)).toBeCloseTo(0.2 * SAFE_MASTER_CEILING, 9); expect(busLevel(s, 'effects', false)).toBeCloseTo(SAFE_MASTER_CEILING, 9); expect(busLevel(s, 'music', false)).toBeCloseTo(0.7 * SAFE_MASTER_CEILING, 9);
});
test('master never exceeds the safe ceiling', () => { for (const b of ['voice', 'music', 'effects'] as const) expect(busLevel({ ...DEFAULT_AUDIO, masterVolume: 1, voiceVolume: 1, musicVolume: 1, effectsVolume: 1, musicEnabled: true }, b, false)).toBeLessThanOrEqual(SAFE_MASTER_CEILING); });
test('mute and toggles silence', () => {
  expect(busLevel({ ...DEFAULT_AUDIO, musicEnabled: true }, 'effects', true)).toBe(0);
  expect(busLevel({ ...DEFAULT_AUDIO, soundEffectsEnabled: false }, 'effects', false)).toBe(0); expect(busLevel({ ...DEFAULT_AUDIO, voiceEnabled: false }, 'voice', false)).toBe(0); expect(busLevel(DEFAULT_AUDIO, 'music', false)).toBe(0);
});
test('music ducks under speech', () => { const s = { ...DEFAULT_AUDIO, musicEnabled: true }; expect(busLevel(s, 'music', false, true)).toBeCloseTo(busLevel(s, 'music', false) * 0.3, 9); });
