# Blaze on a Google Cloud trial server

For testing, for up to 90 days. Script: `tools/blaze_server/blaze-cloud.sh`.

Server: machine type e2-standard-4 (4 cores, 16 GB), region us-central1, Ubuntu 24.04 LTS x86/64, 30 GB balanced disk, HTTP and HTTPS boxes left unticked.
At about US$98 a month for the machine plus disk and address, the US$300 credit lasts a little under 90 days.
The trial closes by itself: Google stops the server and may delete its data, so keep model files on Hugging Face or a computer.

1. Open SSH in the browser, upload `blaze-cloud.sh`, run `sudo bash blaze-cloud.sh`.
2. Show the key with `sudo cat /etc/blaze/key`. Type the address and key in Pesa, Assistant, Pesa AI.
3. Other model: upload the file to huggingface.co/blaziboy28/Blaze, then `sudo bash blaze-cloud.sh FILE.gguf`. Going back is the same command with the old name.
4. Switch the web address off: `sudo tailscale funnel reset`. Stop paying credit: stop the VM in the console.

Shop questions and the figures Blaze needs pass through this server. The script writes no question text to the logs. The privacy wording must mention it before other shops use it.

Tested with the real llama-server and the real Blaze q4 model: install, start, answer, wrong key refused, browser access from Pesa, second run keeps the key, wrong names refused. Not tested: a real Google server, real systemd, real Tailscale, and the engine download from GitHub.
`/health` answers without a key, so "Test Blaze computer" in Pesa does not prove the key is right. Ask a question to be sure.
