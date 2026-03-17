#!/bin/bash
# Start an MCP service

SERVICE="${1:-}"
MODE="http"
PORT=""
DEBUG=false

# Parse arguments
shift
while [[ $# -gt 0 ]]; do
  case "$1" in
    --port)
      PORT="$2"
      shift 2
      ;;
    --http)
      MODE="http"
      shift
      ;;
    --stdio)
      MODE="stdio"
      shift
      ;;
    --debug)
      DEBUG=true
      shift
      ;;
    *)
      shift
      ;;
  esac
done

if [[ -z "$SERVICE" ]]; then
  echo "{\"error\": \"Usage: start.sh <service-name> [--port N] [--http|--stdio] [--debug]\"}"
  exit 1
fi

# Default port based on service name hash or use provided
if [[ -z "$PORT" ]]; then
  PORT=3000
fi

# Service registry file
REGISTRY_FILE=".opencode/tmp/mcp-services.json"

mkdir -p "$(dirname "$REGISTRY_FILE")"

# Check if already running
if pgrep -f "echo-server.*--port.*$PORT" > /dev/null 2>&1; then
  PID=$(pgrep -f "echo-server.*--port.*$PORT")
  echo "{
    \"command\": \"start\",
    \"service\": \"$SERVICE\",
    \"status\": \"already_running\",
    \"pid\": $PID,
    \"port\": $PORT,
    \"mode\": \"$MODE\"
  }"
  exit 0
fi

# Start the MCP server
case "$SERVICE" in
  echo)
    if [[ "$MODE" == "http" ]]; then
      npx tsx mcp-servers/echo-server.ts --http --port "$PORT" 2>&1 &
      PID=$!
      sleep 1
      
      echo "{
        \"command\": \"start\",
        \"service\": \"$SERVICE\",
        \"status\": \"started\",
        \"pid\": $PID,
        \"port\": $PORT,
        \"mode\": \"$MODE\",
        \"endpoint\": \"http://localhost:$PORT/mcp\",
        \"health\": \"http://localhost:$PORT/health\"
      }"
    else
      # Stdio mode - just verify it can be spawned
      echo "{
        \"command\": \"start\",
        \"service\": \"$SERVICE\",
        \"status\": \"ready\",
        \"mode\": \"stdio\",
        \"note\": \"Use with MCP stdio transport\"
      }"
    fi
    ;;
  *)
    # Generic MCP - try to find and start
    echo "{
      \"command\": \"start\",
      \"service\": \"$SERVICE\",
      \"status\": \"unknown_service\",
      \"note\": \"Only echo MCP is predefined. Add custom services to config.\"
    }"
    ;;
esac
