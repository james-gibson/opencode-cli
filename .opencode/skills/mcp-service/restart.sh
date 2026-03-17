#!/bin/bash
# Restart an MCP service

SERVICE="${1:-}"

if [[ -z "$SERVICE" ]]; then
  echo "{\"error\": \"Usage: restart.sh <service-name> [--port N]\"}"
  exit 1
fi

# Get current PID before stopping
OLD_PID=$(pgrep -f "$SERVICE" 2>/dev/null | head -1)

# Stop the service
bash .opencode/skills/mcp-service/stop.sh "$SERVICE" 2>/dev/null

# Small delay
sleep 1

# Start again with any provided args
PORT=""
shift
while [[ $# -gt 0 ]]; do
  if [[ "$1" == "--port" ]]; then
    PORT="$2"
  fi
  shift
done

# Start fresh
if [[ -n "$PORT" ]]; then
  bash .opencode/skills/mcp-service/start.sh "$SERVICE" --port "$PORT" --http
else
  bash .opencode/skills/mcp-service/start.sh "$SERVICE" --http
fi
