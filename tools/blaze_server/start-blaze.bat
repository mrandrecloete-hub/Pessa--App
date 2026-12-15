@echo off
rem Starts Blaze as a fast server on this Windows computer (llama.cpp llama-server).
rem 1. Put llama-server.exe (from the llama.cpp release for Windows) and blaze-v2-q4_k_m.gguf in this folder.
rem 2. Change THE_KEY below to a long random phrase (at least 20 characters). Pesa asks for the same key.
rem 3. Double click this file. Leave the window open while shops use Blaze.
set THE_KEY=CHANGE-THIS-TO-A-LONG-RANDOM-PHRASE
set THREADS=%NUMBER_OF_PROCESSORS%
if "%THE_KEY%"=="CHANGE-THIS-TO-A-LONG-RANDOM-PHRASE" (
  echo Please open this file in Notepad and change THE_KEY first.
  pause
  exit /b 1
)
llama-server.exe -m blaze-v2-q4_k_m.gguf --host 127.0.0.1 --port 8080 -c 4096 -t %THREADS% --api-key %THE_KEY% --no-webui
pause
