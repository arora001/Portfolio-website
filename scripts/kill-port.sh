#!/usr/bin/env bash

# Kills any process running on the specified PORT (defaults to 3000 or $PORT)
PORT="${1:-${PORT:-3000}}"

PIDS=$(lsof -ti ":$PORT" 2>/dev/null)

if [ -n "$PIDS" ]; then
  echo "[kill-port] Killing process(es) on port $PORT: $PIDS"
  echo "$PIDS" | xargs kill -9 2>/dev/null
  echo "[kill-port] Port $PORT is now free."
else
  echo "[kill-port] Port $PORT is free."
fi
