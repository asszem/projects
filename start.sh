#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if [[ ! -x node_modules/.bin/vite ]]; then
  npm ci --include=dev
fi

exec npm run dev -- "$@"
