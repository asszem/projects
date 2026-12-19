#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if [[ ! -x node_modules/.bin/vite ]]; then
  npm ci --include=dev
fi

if [[ ! -f .env.editor ]]; then
  printf '%s\n' 'Starting preview only. See docs/editor-publishing.md to configure the editor.'
  exec npm run dev -- "$@"
fi

# Give npm and its editor subprocess a group that can be stopped together.
set -m
npm run editor &
editor_pid=$!
set +m

stop_editor() {
  kill -- "-$editor_pid" 2>/dev/null || true
  wait "$editor_pid" 2>/dev/null || true
}

trap stop_editor EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
npm run dev -- "$@"
