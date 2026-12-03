/** Safe lookups into the generated registry. A missing id returns null, never a bad require(),
 * so the UI can show a fallback instead of referencing a file that does not exist. */
import type { ImageSourcePropType } from 'react-native';
import { AUDIO, IMAGES, SPOKEN_TEXT, VIDEOS } from './registry.generated';

export const imageSource = (id: string): ImageSourcePropType | null => IMAGES[id] ?? null;
export const audioSource = (id: string): number | null => AUDIO[id] ?? null;
export const videoSource = (id: string): number | null => VIDEOS[id] ?? null;
export const spokenText = (id: string): string | null => SPOKEN_TEXT[id] ?? null;

/** Recorded coach clip for each exercise id. Only used when the clip exists in the registry. */
const EXERCISE_VOICE: Record<string, string> = {
  'db-press': 'audio/exercise-instructions/ex_db_press', squat: 'audio/exercise-instructions/ex_squat', plank: 'audio/exercise-instructions/ex_plank',
  march: 'audio/exercise-instructions/ex_march', bridge: 'audio/exercise-instructions/ex_bridge', stretch: 'audio/exercise-instructions/ex_side_stretch',
};
export const exerciseVoiceId = (exerciseId: string): string | null => { const id = EXERCISE_VOICE[exerciseId]; return id && audioSource(id) != null ? id : null; };

export const VOICE = {
  countdown: { 3: 'audio/countdown/three', 2: 'audio/countdown/two', 1: 'audio/countdown/one' } as Record<number, string>,
  rest: 'audio/coach-voice/rest', halfway: 'audio/coach-voice/halfway', workoutComplete: 'audio/workout-completion/workout_complete',
} as const;

/** Cover photo per workout. Only workouts whose photo genuinely matches are listed; the rest use the fallback tile. */
export const WORKOUT_COVER: Record<string, string> = { 'starter-full-body': 'photography/strength/dumbbell-curl-green' };
