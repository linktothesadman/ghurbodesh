@echo off
rem Double-click this file (or run .\run-demo.bat in PowerShell) to update and start the whole GhurboDesh demo.
rem To load the demo data again, double-click reset-demo.bat instead.
title GhurboDesh demo
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 goto start
if not exist ".git" goto start

echo Getting the latest version from GitHub...
rem Package lock files can be rewritten by "npm install"; put them back so the update is not blocked.
git checkout -- web/package-lock.json api/package-lock.json >nul 2>nul
rem Keep "git pull" ending at the same byte: copies that update themselves go on reading right after it. ---------------
git pull --ff-only --autostash
if errorlevel 1 echo Could not download the latest version (see the message above). Starting the version on this computer.

:start
rem Python runs the app (API + database); Node.js builds the website.
set "PY="
py -3 -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul && set "PY=python"
if not defined PY goto nopython
where node >nul 2>nul
if errorlevel 1 goto nonode
%PY% scripts\start.py %*
echo.
pause
exit /b

:nopython
echo.
echo Python 3.10 or newer is not installed. Install it from https://www.python.org/downloads/
echo (tick "Add python.exe to PATH" in the installer), then run this file again.
echo.
pause
exit /b 1

:nonode
echo.
echo Node.js is not installed (it builds the website). Install the LTS version from https://nodejs.org, then run this file again.
echo.
pause
exit /b 1
