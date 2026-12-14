#!/bin/bash
# Mac: double-click this file in Finder to update and start the whole GhurboDesh demo (same as run-demo.bat on Windows).
# To load the demo data again, double-click reset-demo.command instead.
# Everything is inside main() so bash reads the whole file before running it: "git pull" may rewrite this file.

# A command is usable unless it is one of Apple's placeholders in /usr/bin that only offer to install the developer tools
usable() {
  local path
  path=$(command -v "$1" 2>/dev/null) || return 1
  case "$path" in
    /usr/bin/*) xcode-select -p >/dev/null 2>&1 ;;
    *) return 0 ;;
  esac
}

# The first Python 3.10 or newer: python.org installs, Homebrew, or the developer tools' python3
find_python() {
  local py
  for py in python3.13 python3.12 python3.11 python3.10 python3; do
    if usable "$py" && "$py" -c "import sys; sys.exit(sys.version_info < (3, 10))" >/dev/null 2>&1; then
      echo "$py"
      return 0
    fi
  done
  return 1
}

finish() {
  echo
  read -r -p "Press Enter to close this window..." _
  exit "${1:-0}"
}

main() {
  cd "$(dirname "$0")" || finish 1
  printf '\033]0;GhurboDesh demo\007'
  # Finder starts this with a short PATH: add the usual places for Python, Node.js and Git
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
  for dir in /Library/Frameworks/Python.framework/Versions/*/bin; do [ -d "$dir" ] && PATH="$PATH:$dir"; done

  if usable git && [ -d .git ]; then
    echo "Getting the latest version from GitHub..."
    # Package lock files can be rewritten by "npm install"; put them back so the update is not blocked.
    git checkout -- web/package-lock.json >/dev/null 2>&1
    git pull --ff-only --autostash || echo "Could not download the latest version (see the message above). Starting the version on this computer."
  fi

  # Python runs the app (API + database); Node.js builds the website.
  local py
  if ! py=$(find_python); then
    echo
    echo "Python 3.10 or newer is not installed. Install it from https://www.python.org/downloads/"
    echo "(or with Homebrew: brew install python), then run this file again."
    finish 1
  fi
  if ! usable node; then
    echo
    echo "Node.js is not installed (it builds the website). Install the LTS version from https://nodejs.org, then run this file again."
    finish 1
  fi
  "$py" scripts/start.py "$@"
  finish $?
}

main "$@"
exit
