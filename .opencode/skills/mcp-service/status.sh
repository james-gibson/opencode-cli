#!/bin/bash
# Check status of an MCP service

SERVICE="${1:-}"

if [[ -z "$SERVICE" ]]; then
  echo "{\"error\": \"Usage: status.sh <service-name>\"}"
  exit 1
fi

# Find process by service name
PIDS=$(pgrep -f "$SERVICE" 2>/dev/null)

if [[ -z "$PIDS" ]]; then
  echo "{
    \"command\": \"status\",
    \"service\": \"$SERVICE\",
    \"running\": false
  }"
  exit 0
fi

# Get info for first matching process
PID=$(echo "$PIDS" | head -1)

# Get port if HTTP - use portable grep
PORT=""
ENDPOINT=""
MODE="stdio"

if ps -p $PID > /dev/null 2>&1; then
  ARGS=$(ps -p $PID -o args= 2>/dev/null)
  if echo "$ARGS" | grep -q "\-\-port"; then
    PORT=$(echo "$ARGS" | sed 's/.*--port[= ]*\([0-9]*\).*/\1/')
    MODE="http"
    if [[ -n "$PORT" ]]; then
      ENDPOINT="http://localhost:$PORT/mcp"
    fi
  fi
fi

echo "{
  \"command\": \"status\",
  \"service\": \"$SERVICE\",
  \"running\": true,
  \"pid\": $PID,
  \"port\": $([ -n "$PORT" ] && echo "$PORT" || echo "null"),
  \"mode\": \"$MODE\",
  \"endpoint\": $([ -n "$ENDPOINT" ] && echo "\"$ENDPOINT\"" || echo "null")
}"
