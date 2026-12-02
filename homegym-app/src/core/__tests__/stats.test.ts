import { allTime, weekStats } from '../stats';
import type { SessionRecord } from '@/store/app-store';
const NOW = new Date(2026, 5, 10, 12).getTime();
const rec = (daysAgo: number, active = 120, completed = 3): SessionRecord => ({ id: String(daysAgo), workoutId: 'w', workoutName: 'W', at: NOW - daysAgo * 86400000, activeSeconds: active, completed, skipped: 0, totalExercises: 3, repsRecorded: 0, repsByExercise: {}, status: 'COMPLETED' });
test('empty history gives zeros, not invented numbers', () => {
  const w = weekStats([], 3, NOW); expect(w.sessions).toBe(0); expect(w.consistency).toBe(0); expect(w.perDay).toEqual([0, 0, 0, 0, 0, 0, 0]); expect(allTime([])).toEqual({ sessions: 0, activeMinutes: 0, exercises: 0 });
});
test('counts only the last 7 days and caps consistency at 1', () => {
  const h = [rec(0), rec(0), rec(1), rec(2), rec(8)]; const w = weekStats(h, 3, NOW);
  expect(w.sessions).toBe(4); expect(w.consistency).toBe(1); expect(w.perDay[6]).toBe(2); expect(w.perDay[5]).toBe(1); expect(allTime(h).sessions).toBe(5);
});
test('minutes round from active seconds', () => { expect(weekStats([rec(0, 90), rec(1, 90)], 3, NOW).activeMinutes).toBe(3); });
