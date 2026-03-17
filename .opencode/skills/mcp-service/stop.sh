#!/bin/bash
# Stop an MCP service by name or port

SERVICE="${1:-}"
PORT="${2:-}"

if [[ -z "$SERVICE" && -z "$PORT" ]]; then
  echo "{\"error\": \"Usage: stop.sh <service-name> [port]\"}"
  exit 1
fi

KILLED_PID=""

if [[ -n "$PORT" ]]; then
  # Stop by port
  PID=$(lsof -ti :$PORT 2>/dev/null)
  if [[ -n "$PID" ]]; then
    kill $PID 2>/dev/null
    KILLED_PID="$PID"
  fi
else
  # Stop by service name pattern
  PIDS=$(pgrep -f "$SERVICE" 2>/dev/null)
  if [[ -n "$PIDS" ]]; then
    for pid in $PIDS; do
      kill $pid 2>/dev/null && KILLED_PID="$pid"
    done
  fi
fi

if [[ -n "$KILLED_PID" ]]; then
  echo "{
    \"command\": \"stop\",
    \"service\": \"$SERVICE\",
    \"port\": \"$PORT\",
    \"status\": \"stopped\",
    \"killed_pid\": $KILLED_PID
  }"
else
  echo "{
    \"command\": \"stop\",
    \"service\": \"$SERVICE\",
    \"port\": \"$PORT\",
    \"status\": \"not_running\"
  }"
fi
