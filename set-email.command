#!/bin/bash
# Mac: double-click this file to turn on real email (Brevo, Gmail or Resend) for booking check-in codes.
cd "$(dirname "$0")" || exit 1
printf '\033]0;GhurboDesh email setup\007'
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for dir in /Library/Frameworks/Python.framework/Versions/*/bin; do [ -d "$dir" ] && PATH="$PATH:$dir"; done
py=""
for candidate in python3.13 python3.12 python3.11 python3.10 python3; do
  path=$(command -v "$candidate" 2>/dev/null) || continue
  # Skip Apple's placeholder python3 when the developer tools are not installed (it only opens an install prompt)
  case "$path" in /usr/bin/*) xcode-select -p >/dev/null 2>&1 || continue ;; esac
  py=$candidate
  break
done
if [ -z "$py" ]; then
  echo "Python is not installed. Install it from https://www.python.org/downloads/ and run this again."
else
  "$py" scripts/set_email.py
fi
echo
read -r -p "Press Enter to close this window..." _
