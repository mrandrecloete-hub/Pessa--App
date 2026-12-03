# HomeGym Pro media status

Rebuild after adding or removing any file under `assets/media/`: `npm run media`
(writes `assets/media/media-manifest.json` and `src/media/registry.generated.ts`, and fails if a file has no licence rule in `tools/media-licences.json`).
The app reads media only through `src/media` lookups, so a missing id shows a fallback and never a broken require.

## What exists
| Area | Status |
|---|---|
| Voice (Power Coach) | 22 MP3 clips, ElevenLabs eleven_v4, voice Kerry, mastered to about -18 LUFS with true peak at or below -1.2 dBFS. Licence: **to verify** (generated on a free plan; check the terms before commercial use). |
| Photography | 4 photos, cropped from user supplied screenshots: strength, cardio, core, home-workouts. Origin and licence **unverified**. The jump-rope photo is **off palette** (red and blue light). |
| Exercise videos | **None.** `ExerciseVideo` shows "not available yet" and plays a file as soon as one is added at `videos/exercise-demonstrations/<exercise id>.mp4`. |
| Background music | **None.** The app still uses the generated beat loop (`assets/audio/beat.wav`), which is a stand-in, not licensed music. |
| Flexibility and recovery photos, programme covers, dashboard, onboarding, wallpapers, watermarks, branding photos | **None yet.** Folders exist, empty. |
| App icon, adaptive icon, splash and logo | Built from the logo you supplied (background removed here). Same licence status as the photos: origin and rights **unverified**. A branding copy is in `assets/media/branding/`. No monochrome (themed) Android icon yet. |

## Where the voice is used in the app
Countdown numbers, exercise instruction on each exercise start, rest, halfway (once, after real progress passes 50 percent, only when no other clip is playing) and workout complete.
If a clip is missing or fails to play, the phone's own voice says the line instead.
Clips that exist but are **not wired to anything yet**: welcome, workout_start, countdown (the combined clip), recovery, safety_pain, safety_diet, safety_medical, motivation, achievement. The AI Coach is not connected and there is no achievement logic, so nothing triggers them.

## Not verified
Nothing here has been played on a phone. The clips were measured, not listened to. The export bundles all 22 clips and 8 photo files for Android.
