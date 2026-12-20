@echo off
rem Starts Blaze as a fast server on this Windows computer (llama.cpp llama-server).
rem Put this file in the same folder as llama-server.exe and the Blaze model file (any file ending in .gguf).
rem Change THE_KEY below to a long random phrase (at least 20 characters, no spaces). Pesa asks for the same key.
rem Double click this file and leave the window open while shops use Blaze.
cd /d "%~dp0"
set THE_KEY=CHANGE-THIS-TO-A-LONG-RANDOM-PHRASE
set THREADS=%NUMBER_OF_PROCESSORS%
if "%THE_KEY%"=="CHANGE-THIS-TO-A-LONG-RANDOM-PHRASE" (
  echo Please open this file in Notepad and change THE_KEY first.
  pause
  exit /b 1
)
set MODEL=
for %%f in (*.gguf*) do set MODEL=%%f
if "%MODEL%"=="" (
  echo No Blaze model file was found in this folder: %CD%
  echo Put the Blaze .gguf file in this folder and try again.
  dir /b
  pause
  exit /b 1
)
echo Folder: %CD%
echo Model:  %MODEL%
if not exist llama-server.exe (
  echo llama-server.exe is not in this folder. Move this file next to llama-server.exe.
  pause
  exit /b 1
)
llama-server.exe -m "%MODEL%" --host 127.0.0.1 --port 8080 -c 4096 -t %THREADS% --api-key %THE_KEY% --no-webui
pause
