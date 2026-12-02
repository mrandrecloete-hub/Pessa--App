import type { SessionRecord } from '@/store/app-store';
const DAY = 86400000;
export const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Every figure comes from recorded sessions. No sessions means zeros and an empty state, never invented numbers. */
export function weekStats(history: SessionRecord[], goal: number, now: number) {
  const today = startOfDay(now); const days = Array.from({ length: 7 }, (_, i) => today - (6 - i) * DAY);
  const perDay = days.map((d) => history.filter((s) => startOfDay(s.at) === d).length);
  const inWeek = history.filter((s) => s.at >= days[0] && s.at < today + DAY);
  const sessions = inWeek.length;
  return { days, perDay, sessions, activeMinutes: Math.round(inWeek.reduce((a, s) => a + s.activeSeconds, 0) / 60),
    exercises: inWeek.reduce((a, s) => a + s.completed, 0), consistency: goal > 0 ? Math.min(1, sessions / goal) : 0, goal };
}
export function allTime(history: SessionRecord[]) {
  return { sessions: history.length, activeMinutes: Math.round(history.reduce((a, s) => a + s.activeSeconds, 0) / 60), exercises: history.reduce((a, s) => a + s.completed, 0) };
}
