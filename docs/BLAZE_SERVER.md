# Blaze on your own computer (fast)

Blaze running inside a phone or a browser uses one thread and is slow. Running it on your own computer with llama.cpp uses every core, and it remembers the long fixed start of each question, so answers come much sooner. Pesa devices then ask that computer instead of loading the model themselves.

Honest limits: the computer must be on and online while shops use Blaze. Shop questions and the small facts Blaze asks for (totals, stock lines, customer names it needs) pass through this computer, so keep it private and do not turn on request logging. This is not claimed to be 100 percent secure; what applies to client data and privacy is to be confirmed with the relevant legal bodies, authorities and entities of Namibia. A small model can be wrong, and Pesa still checks its amounts against your shop figures.

## Steps (Windows)
1. Download the Windows release of llama.cpp (github.com/ggml-org/llama.cpp, Releases) and unzip it into a new folder. Put `blaze-v2-q4_k_m.gguf` in the same folder (it is on Hugging Face, blaziboy28/Blaze).
2. Copy `tools/blaze_server/start-blaze.bat` into that folder, open it in Notepad and change `THE_KEY` to a long random phrase. Double click it. Leave it open.
3. Make it reachable from the shops over HTTPS. With Tailscale installed: run `tailscale funnel 8080` (or `tailscale serve` for devices that are on your own tailnet). Tailscale prints an address such as `https://yourpc.yourtailnet.ts.net`. The port 8080 itself is never opened to the internet.
4. In Pesa: Assistant, Pesa AI. Under "Blaze on your own computer or server" type the address and the same key, then tap "Test Blaze computer". Tap Save. Do this on each device, or on the first device and copy the same two values to the others.
5. Ask Blaze a question. The answer says "Answered by Blaze on your own computer or server".

If that computer is off or cannot be reached, Pesa uses Blaze on the device when it is turned on and downloaded, otherwise the normal assistant answers. "Never send shop data off this device" switches this route off.

## How it works
Pesa builds the same text Blaze was trained on, sends it to `POST /completion` with the key as a bearer token, runs the read only shop tools on the device that asked, and sends the tool results back in the next step. Nothing is changed by Blaze.
