import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AudioSettings, DEFAULT_AUDIO, sanitizeAudio } from '@/core/audio-settings';
import type { Summary } from '@/core/workout-engine';

export interface SessionRecord extends Summary { id: string; workoutId: string; workoutName: string; at: number }
interface InProgress { workoutId: string; snapshot: string }
interface AppState {
  audio: AudioSettings; muted: boolean; weeklyGoal: number; history: SessionRecord[]; inProgress: InProgress | null; hydrated: boolean;
  setAudio: (p: Partial<AudioSettings>) => void; setMuted: (m: boolean) => void; setWeeklyGoal: (n: number) => void;
  addSession: (s: SessionRecord) => void; setInProgress: (p: InProgress | null) => void; clearHistory: () => void;
}
export const useApp = create<AppState>()(persist((set, get) => ({
  audio: DEFAULT_AUDIO, muted: false, weeklyGoal: 3, history: [], inProgress: null, hydrated: false,
  setAudio: (p) => set({ audio: sanitizeAudio({ ...get().audio, ...p }) }),
  setMuted: (m) => set({ muted: m }),
  setWeeklyGoal: (n) => set({ weeklyGoal: Math.min(7, Math.max(1, Math.round(n))) }),
  addSession: (s) => set({ history: [...get().history, s] }),
  setInProgress: (p) => set({ inProgress: p }),
  clearHistory: () => set({ history: [] }),
}), {
  name: 'hgp.app.v1', storage: createJSONStorage(() => AsyncStorage),
  partialize: (s) => ({ audio: s.audio, weeklyGoal: s.weeklyGoal, history: s.history, inProgress: s.inProgress }),
  merge: (persisted, cur) => { const p = (persisted ?? {}) as Partial<AppState>; return { ...cur, ...p, audio: sanitizeAudio(p.audio), hydrated: true }; },
  onRehydrateStorage: () => (state) => { if (state) state.hydrated = true; },
}));
