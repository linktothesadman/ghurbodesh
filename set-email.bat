@echo off
rem Double-click this file to turn on real email (Brevo, Gmail or Resend) for booking check-in codes.
title GhurboDesh email setup
cd /d "%~dp0"
set "PY="
py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys" >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python is not installed. Install it from https://www.python.org/downloads/ and run this again.
  pause
  exit /b 1
)
%PY% scripts\set_email.py
echo.
pause
