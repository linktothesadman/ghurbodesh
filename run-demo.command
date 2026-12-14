#!/bin/bash
# macOS equivalent of run-demo.bat
cd -- "$(dirname -- "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
printf '\033]0;GhurboDesh demo\007'
finish() {
    local status="$1"
    if [ -t 0 ]; then
        printf '\nPress Return to close this window... '
        read -r _
    fi
    exit "$status"
}
if command -v git >/dev/null 2>&1 && [ -e .git ]; then
    echo 'Getting the latest version from GitHub...'
    # Restore tracked lock files individually (the old API lock may not exist).
    for lock in web/package-lock.json api/package-lock.json; do
        if git ls-files --error-unmatch -- "$lock" >/dev/null 2>&1; then
            git checkout -- "$lock" >/dev/null 2>&1
        fi
    done
    git pull --ff-only --autostash || echo 'Could not download the latest version. Starting the version on this computer.'
fi
PY=''
for candidate in python3 python; do
    if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; sys.exit(sys.version_info < (3, 10))' >/dev/null 2>&1; then
        PY="$candidate"
        break
    fi
done
if [ -z "$PY" ]; then
    echo 'Python 3.10 or newer is required: https://www.python.org/downloads/'
    finish 1
fi
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo 'Install Node.js 22 LTS or newer (including npm): https://nodejs.org/'
    finish 1
fi
if [ ! -f scripts/start.py ]; then
    echo 'Missing scripts/start.py. Place this launcher in the ghurbodesh project folder.'
    finish 1
fi
"$PY" scripts/start.py "$@"
finish "$?"
