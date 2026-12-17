@echo off
title J.A.R.V.I.S AI Backend
cd /d "%~dp0backend"

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Created backend\.env
  echo Add your FreeLLMAPI Unified API Key, save the file, then run this file again.
  notepad ".env"
  pause
  exit /b 0
)

where py >nul 2>nul
if errorlevel 1 (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python 3 was not found. Install Python 3 and enable Add Python to PATH.
    pause
    exit /b 1
  )
  set PY=python
) else (
  set PY=py
)

if not exist ".venv\Scripts\python.exe" (
  %PY% -m venv .venv
)
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
echo.
echo Checking FreeLLMAPI at http://127.0.0.1:31415
echo Starting JARVIS backend at http://127.0.0.1:8765
python -m uvicorn main:app --host 127.0.0.1 --port 8765
pause
