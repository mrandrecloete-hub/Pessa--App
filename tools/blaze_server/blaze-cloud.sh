#!/bin/bash
# Puts Blaze on an Ubuntu cloud server (made for Google Cloud: Ubuntu 24.04, 4 cores, 16 GB memory, 30 GB disk).
#   sudo bash blaze-cloud.sh                        installs everything with the current Blaze model
#   sudo bash blaze-cloud.sh NEW-MODEL-FILE.gguf    changes to another model file from the same Hugging Face page
# Safe to run again. The secret key is kept on this server only, in /etc/blaze/key.
# Port 8080 is never opened to the internet: visitors come in over HTTPS through Tailscale, and need the key.
set -euo pipefail
REPO="https://huggingface.co/blaziboy28/Blaze/resolve/main"
FILE="${1:-blaze-v2-q8.gguf}"
DIR=/opt/blaze; KEYFILE=/etc/blaze/key
say(){ echo; echo "== $*"; }
stop(){ echo; echo "STOPPED: $*"; exit 1; }
trap 'echo; echo "STOPPED at line $LINENO. Copy the last lines above (never the key) and ask for help."' ERR

[ "$(id -u)" = 0 ] || stop "start it with sudo in front: sudo bash blaze-cloud.sh"
[[ "$FILE" =~ ^[A-Za-z0-9._-]+\.gguf$ ]] || stop "give only the model file name, ending in .gguf"
[ "$(uname -m)" = x86_64 ] || stop "this server has the wrong processor type. Choose machine type e2-standard-4."

say "1 of 5  Tools"
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq curl ca-certificates openssl libgomp1 python3 >/dev/null
id blaze >/dev/null 2>&1 || useradd --system --home "$DIR" --shell /usr/sbin/nologin blaze
mkdir -p "$DIR/models" /etc/blaze

say "2 of 5  Blaze engine (llama.cpp)"
if [ ! -x "$DIR/engine/llama-server" ]; then
  URL=$(curl -fsSL --retry 3 https://api.github.com/repos/ggml-org/llama.cpp/releases/latest | grep -oE 'https://[^"]+-bin-ubuntu-x64\.(tar\.gz|zip)' | head -n 1 || true)
  [ -n "$URL" ] || stop "the engine download was not found on GitHub. Try again in an hour."
  T=$(mktemp -d); curl -fL --retry 3 --progress-bar -o "$T/engine" "$URL"
  mkdir "$T/out"
  case "$URL" in *.zip) python3 -m zipfile -e "$T/engine" "$T/out";; *) tar -xzf "$T/engine" -C "$T/out";; esac
  BIN=$(find "$T/out" -name llama-server | head -n 1); [ -n "$BIN" ] || stop "the engine download has no llama-server in it."
  rm -rf "$DIR/engine"; cp -a "$(dirname "$BIN")" "$DIR/engine"; chmod +x "$DIR/engine/llama-server"; rm -rf "$T"
fi
echo "ready"

say "3 of 5  Blaze model: $FILE"
if [ ! -s "$DIR/models/$FILE" ]; then
  curl -fL --retry 3 -C - --progress-bar -o "$DIR/models/$FILE.part" "$REPO/$FILE" || stop "could not download $FILE. Check the name on huggingface.co/blaziboy28/Blaze"
  [ "$(head -c 4 "$DIR/models/$FILE.part")" = GGUF ] || { rm -f "$DIR/models/$FILE.part"; stop "that download is not a model file."; }
  mv "$DIR/models/$FILE.part" "$DIR/models/$FILE"
fi
echo "ready"

say "4 of 5  Secret key and start"
if [ ! -s "$KEYFILE" ]; then (umask 077; openssl rand -hex 24 > "$KEYFILE"); fi
chown -R blaze:blaze "$DIR"; chown root:blaze /etc/blaze "$KEYFILE"; chmod 750 /etc/blaze; chmod 640 "$KEYFILE"
# two people at a time, 4096 of working text each: what Blaze was trained for
cat > /etc/systemd/system/blaze.service <<U
[Unit]
Description=Blaze, the Pesa assistant
After=network-online.target
Wants=network-online.target
[Service]
User=blaze
Environment=LD_LIBRARY_PATH=$DIR/engine
ExecStart=$DIR/engine/llama-server -m $DIR/models/$FILE --host 127.0.0.1 --port 8080 -c 8192 -np 2 -t $(nproc) --api-key-file $KEYFILE
Restart=always
RestartSec=5
StandardOutput=null
StandardError=journal
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable blaze >/dev/null 2>&1; systemctl restart blaze
echo "loading the model, this can take a few minutes"
UP=0; for _ in $(seq 150); do if curl -fs -m 3 http://127.0.0.1:8080/health >/dev/null 2>&1; then UP=1; break; fi; sleep 2; done
[ "$UP" = 1 ] || stop "Blaze did not start. Show the reason with: sudo journalctl -u blaze -n 30"
ASK='{"prompt":"<|im_start|>user\nWho are you?<|im_end|>\n<|im_start|>assistant\n","n_predict":40,"temperature":0,"stop":["<|im_end|>"]}'
CODE=$(curl -s -m 60 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -H 'Authorization: Bearer wrong-key' -d "$ASK" http://127.0.0.1:8080/completion)
[ "$CODE" = 401 ] || { systemctl stop blaze; stop "Blaze answered without the right key (code $CODE), so he was switched off."; }
# the key goes to curl through a private pipe, so it never shows in the list of running programs
START=$(date +%s)
curl -fsS -m 180 -K <(printf 'header = "Authorization: Bearer %s"\n' "$(cat "$KEYFILE")") -H 'Content-Type: application/json' -d "$ASK" http://127.0.0.1:8080/completion \
  | python3 -c 'import sys,json; print("Blaze says:", json.load(sys.stdin)["content"].strip())'
echo "Answer time: $(( $(date +%s) - START )) seconds. A wrong key is refused."

say "5 of 5  Secure web address (Tailscale)"
command -v tailscale >/dev/null || curl -fsSL https://tailscale.com/install.sh | sh
tailscale status >/dev/null 2>&1 || { echo "Open the link below in your browser and sign in to Tailscale:"; tailscale up --hostname=blaze-cloud; }
echo "If a link appears now, open it and allow Funnel."
tailscale funnel --bg 8080
ADDR=$(tailscale status --json | python3 -c 'import sys,json; print("https://"+json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))')

echo; echo "=============================================="
echo "BLAZE IS ON"
echo "Address: $ADDR"
echo "Key:     show it with   sudo cat $KEYFILE"
echo "Type both in Pesa. Never send the key in a chat or a picture."
echo "=============================================="
