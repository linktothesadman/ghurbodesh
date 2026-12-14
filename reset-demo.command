#!/bin/bash
# Reset demo data using the same startup process as the normal launcher.
cd -- "$(dirname -- "$0")" || exit 1
printf 'WARNING: This resets the database and removes existing demo changes. Continue? [y/N] '
read -r answer
case "$answer" in
    y|Y|yes|YES) exec /bin/bash ./run-demo.command --reset ;;
    *) echo 'Reset cancelled.' ;;
esac
