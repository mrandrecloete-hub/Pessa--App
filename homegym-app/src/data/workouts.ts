import type { PlanExercise } from '@/core/workout-engine';
export interface Workout { id: string; name: string; level: 'Beginner' | 'Intermediate'; equipment: string; blurb: string; exercises: PlanExercise[] }
const ex = (id: string, name: string, area: string, seconds: number, rest: number, steps: string[], modification: string, safety: string): PlanExercise => ({ id, name, area, seconds, rest, steps, modification, safety });
const press = ex('db-press', 'Dumbbell Shoulder Press', 'Shoulders', 30, 15, ['Stand tall, dumbbells at shoulder height.', 'Press up without locking your elbows.', 'Lower under control.'], 'Beginner: use light weights or no weights.', 'Stop if you feel pain.');
const squat = ex('squat', 'Bodyweight Squat', 'Legs', 30, 15, ['Feet shoulder width apart.', 'Sit back and down, chest up.', 'Drive through your heels to stand.'], 'Beginner: squat to a chair.', 'Keep knees in line with toes. Stop if you feel pain.');
const plank = ex('plank', 'Plank Hold', 'Core', 20, 0, ['Forearms down, elbows under shoulders.', 'Keep your body in one straight line.', 'Breathe steadily.'], 'Beginner: knees down.', 'Stop if your lower back hurts.');
const march = ex('march', 'Marching on the Spot', 'Cardio', 40, 15, ['Lift knees to a comfortable height.', 'Swing your arms.', 'Keep a pace you can talk at.'], 'Lower impact: step slowly and hold a chair.', 'Stop if you feel dizzy or short of breath.');
const bridge = ex('bridge', 'Glute Bridge', 'Legs', 30, 10, ['Lie on your back, knees bent.', 'Press through your heels and lift your hips.', 'Lower slowly.'], 'Beginner: smaller range of movement.', 'Stop if your back or knees hurt.');
const stretch = ex('stretch', 'Standing Side Stretch', 'Mobility', 30, 0, ['Reach one arm overhead.', 'Lean gently to the side.', 'Switch sides halfway.'], 'Hold a wall for balance.', 'Stretch to mild tension, never pain.');
export const WORKOUTS: Workout[] = [
  { id: 'starter-full-body', name: 'Full body basics', level: 'Beginner', equipment: 'Dumbbells optional', blurb: 'Press, squat and plank. A first session.', exercises: [press, squat, plank] },
  { id: 'cardio-starter', name: 'Easy cardio', level: 'Beginner', equipment: 'None', blurb: 'Low impact movement to raise your pulse gently.', exercises: [march, bridge, stretch] },
];
export const findWorkout = (id: string | undefined) => WORKOUTS.find((w) => w.id === id);
export const workoutSeconds = (w: Workout) => w.exercises.reduce((a, e, i) => a + e.seconds + (i < w.exercises.length - 1 ? e.rest : 0), 0);
