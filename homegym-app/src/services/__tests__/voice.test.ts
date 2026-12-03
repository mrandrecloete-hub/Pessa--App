const players: any[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(),
  createAudioPlayer: jest.fn(() => { const p = { volume: 1, loop: false, seekTo: jest.fn(), play: jest.fn(), pause: jest.fn(), addListener: jest.fn() }; players.push(p); return p; }),
}));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import * as Speech from 'expo-speech';
import { audioSource } from '@/media';
import { isVoiceBusy, playVoice, stopSpeech } from '@/services/audio';

beforeEach(() => { jest.clearAllMocks(); players.length = 0; stopSpeech(); });

test('a clip in the registry plays as a recording, not device speech', () => {
  expect(audioSource('audio/coach-voice/halfway')).not.toBeNull();
  expect(playVoice('audio/coach-voice/halfway', 'fallback')).toBe('recorded');
  expect(players[0].play).toHaveBeenCalled(); expect(Speech.speak).not.toHaveBeenCalled(); expect(isVoiceBusy()).toBe(true);
  stopSpeech(); expect(isVoiceBusy()).toBe(false);
});
test('an id that is not in the registry falls back to device speech and never touches a player', () => {
  expect(audioSource('audio/coach-voice/does-not-exist')).toBeNull();
  expect(playVoice('audio/coach-voice/does-not-exist', 'fallback words')).toBe('device');
  expect(players.length).toBe(0); expect((Speech.speak as jest.Mock).mock.calls[0][0]).toBe('fallback words');
});
test('a null id also falls back', () => { expect(playVoice(null, 'x')).toBe('device'); });
test('if the player throws, the fallback speaks instead of crashing the workout', () => {
  const { createAudioPlayer } = require('expo-audio'); (createAudioPlayer as jest.Mock).mockImplementationOnce(() => { throw new Error('no audio'); });
  expect(playVoice('audio/countdown/two', 'two')).toBe('device'); expect(Speech.speak).toHaveBeenCalled(); expect(isVoiceBusy()).toBe(false);
});
test('a second clip interrupts the first by default', () => {
  playVoice('audio/countdown/three', '3'); playVoice('audio/countdown/two', '2');
  expect(players[0].pause).toHaveBeenCalled(); expect(players[1].play).toHaveBeenCalled();
});
