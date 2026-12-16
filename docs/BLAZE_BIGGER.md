# A bigger brain for Blaze (without touching the shops)

Blaze answers in three layers, and only the last one needs a model:
1. Rules inside the app (documents, sales, stock, prices, payments, questions). Fast, free, works offline. This is where most of Blaze's real work is done.
2. Blaze, the small model (Qwen 1.5B fine tuned): on the device, or on your own computer through llama.cpp and Tailscale (docs/BLAZE_SERVER.md). Your computer has 4GB RAM, so a bigger model cannot run there.
3. The Pesa AI server (the `assistant` Supabase function): this is where a much bigger model plugs in, with no change to the app.

## Option A: a bigger model for free or cheap, today (Gemini)
Google Gemini has a free tier. You create the key yourself; never paste it in a chat.
1. Open Google AI Studio, sign in, create an API key.
2. In Supabase, Edge Functions, Secrets, add `GEMINI_API_KEY` with that key. Leave `ANTHROPIC_API_KEY` unset so Gemini becomes the default (gemini-2.5-flash fast, gemini-2.5-pro strong).
3. Deploy the function if it is not deployed: `npx.cmd supabase@latest functions deploy assistant --no-verify-jwt` from the PesaRepo folder.
4. In Pesa: Assistant, Pesa AI, turn on the Pesa AI server (the same key as before). Do not switch on "Never send shop data off this device" if you want the cloud model to answer.
Honest limits: free tiers have request limits and may change; shop questions and the small facts Blaze fetches pass through Google when this route is used. This is not claimed to be 100 percent secure; what applies to client data and privacy is to be confirmed with the relevant legal bodies, authorities and entities of Namibia.

## Option B: your own bigger model on a rented GPU
Run a 7B model (for example Qwen2.5 7B Instruct) with Ollama or vLLM on a rented GPU server, then set the secret `LOCAL_AI_BASE_URL` (OpenAI compatible address, for example https://your-server/v1) and optionally `LOCAL_AI_KEY` and the `AI_MODEL_FAST` / `AI_MODEL_STRONG` names. Monthly cost depends on the provider.

## Option C: make the small Blaze smarter (needs your Colab)
The model learns from `tools/blaze_training/make_dataset.py`. To train Blaze v3: add real questions your clients ask to `teach_more.example.jsonl` (copy it to `teach_more.jsonl`), run the dataset script and the Colab checklist, then upload the new gguf to blaziboy28/Blaze. Training only runs on your Colab, I cannot run it from here.

## What is already smarter in the app (no model)
Natural wording for documents, stock, prices, sales and payments, and a test that runs many phrasings on every release (sweep_t, acts_t, more2_t).
