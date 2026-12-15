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

## Free option: Kokoro on your own PC (no credits)
Kokoro is an open source voice that runs on an ordinary PC. The `speak` function uses it when the secret KOKORO_URL is set, and then the ElevenLabs secrets are not needed.

1. On the PC (Docker Desktop running): `docker run -d --restart unless-stopped -p 8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:latest` (the project advises pinning a release tag instead of latest). Open http://localhost:8880/web to hear voices; `http://localhost:8880/v1/audio/voices` lists their names.
2. Make it reachable from the internet the same way Blaze's model is, with Tailscale Funnel on port 8880, to get an address like https://your-pc.tailnet.ts.net.
3. `supabase secrets set KOKORO_URL=https://your-pc.tailnet.ts.net KOKORO_VOICE=am_michael`, then `supabase functions deploy speak --no-verify-jwt` from the PesaRepo folder.
4. In Pesa, Blaze, switch on "Use the studio voice", press Hear it.

Honest notes: Kokoro has no sign in of its own, so anyone who learns the public address could use it; keep the address private, and stop the Funnel when not needed. The PC must be on and Docker running, otherwise Blaze uses the phone voice. Open source voices sound a little below the best paid ones. Not yet tested by the developer on a real PC.
