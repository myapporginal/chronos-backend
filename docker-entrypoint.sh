#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-true}" = 'true' ]; then
  npm run migration:run:prod
fi

exec node dist/src/main.js
