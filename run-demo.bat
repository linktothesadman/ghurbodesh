@echo off
rem Double-click this file (or run .\run-demo.bat in PowerShell) to update and start the whole GhurboDesh demo.
title GhurboDesh demo
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed. Install the LTS version from https://nodejs.org, then run this file again.
  echo.
  pause
  exit /b 1
)

where git >nul 2>nul
if errorlevel 1 goto start
if not exist ".git" goto start

echo Getting the latest version from GitHub...
rem Package lock files are rewritten by "npm install"; put them back so the update is not blocked.
git checkout -- api/package-lock.json web/package-lock.json >nul 2>nul
git pull --ff-only --autostash
if errorlevel 1 (
  echo.
  echo Could not download the latest version (see the message above^). Starting the version on this computer.
  echo.
)

:start
node scripts\start.js
echo.
pause
