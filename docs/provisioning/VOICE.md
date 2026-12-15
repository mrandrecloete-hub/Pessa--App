# Blaze's ElevenLabs voice

Blaze can speak with a studio voice from ElevenLabs instead of the phone's own voice. The ElevenLabs key stays in your own Supabase project; the app never holds it.

1. In ElevenLabs, add the voice you want to My Voices (the owner chose Veyron, Deep, Bold, Clear and Luxurious). On My Voices, open the three dots for it and choose Copy voice ID.
2. Create an API key in ElevenLabs (Developers, API keys). Keep it private.
3. In a terminal, in the project folder:
   - `supabase secrets set ELEVENLABS_API_KEY=your-key ELEVENLABS_VOICE_ID=the-voice-id`
   - `supabase functions deploy speak --no-verify-jwt`
   The function reuses the PESA_AI_KEY you already set for the assistant function.
4. In Pesa, open Blaze and switch on "Use the ElevenLabs voice". Press Hear it.

Notes
- Every spoken line uses ElevenLabs credits (characters). The function caps requests (120 an hour, 20000 characters a day) so credits cannot run away; change with SPEAK_HOURLY_LIMIT and SPEAK_DAILY_CHARS.
- If the function cannot be reached or the cap is reached, Blaze falls back to the phone's own voice and says so once.
- Text sent for speech is cut to 500 characters, web links are removed, and nothing is logged.
- Test the handler with `node tests/speak_t.mjs`.
