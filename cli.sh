#!/bin/bash

# Get the directory where this script is located (resolve symlinks)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

PORT_CONFIG_PATH="$SCRIPT_DIR/src/port-config.json"
SERVER_URL=""
SESSION_ID=""
PORT_OVERRIDE=""
DEFAULT_PORT=""
REMAINING_ARGS=()
STATUS_ROWS=()
DISCOVERY_HOSTS=()
DISCOVERY_PORTS=()
LOCAL_PROBE_HOSTS=()
STATUS_PROBE_HOST="127.0.0.1"
STATUS_DISPLAY_HOST="localhost"

if [ ! -f "$PORT_CONFIG_PATH" ]; then
  echo "Missing port configuration: $PORT_CONFIG_PATH"
  exit 1
fi

# Parse CLI arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --url)
      SERVER_URL="$2"
      shift 2
      ;;
    --session|-s)
      SESSION_ID="$2"
      shift 2
      ;;
    --port)
      PORT_OVERRIDE="$2"
      shift 2
      ;;
    *)
      REMAINING_ARGS+=("$1")
      shift
      ;;
  esac
done

validate_port() {
  local port=$1
  [[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ]
}

PORT_CONFIG_DATA=$(node --input-type=module - "$PORT_CONFIG_PATH" <<'NODE'
import { readFileSync } from "node:fs";

const [configPath] = process.argv.slice(2);
const config = JSON.parse(readFileSync(configPath, "utf8"));

console.log(["DEFAULT", config.defaultCliServerPort].join("\t"));

for (const key of config.statusOrder) {
  const entry = config.ports[key];
  console.log([
    "STATUS",
    key,
    entry.label,
    String(entry.port),
    entry.healthPath || "/health",
    entry.kind,
    entry.cliCandidate ? "1" : "0",
  ].join("\t"));
}

for (const host of config.localProbeHosts || []) {
  console.log(["LOCAL_HOST", host].join("\t"));
}

console.log(["STATUS_PROBE_HOST", config.statusProbeHost || "127.0.0.1"].join("\t"));
console.log(["STATUS_DISPLAY_HOST", config.statusDisplayHost || "localhost"].join("\t"));

for (const host of config.networkDiscoveryHosts || []) {
  console.log(["HOST", host].join("\t"));
}
NODE
)

while IFS=$'\t' read -r record_type field1 field2 field3 field4 field5 field6; do
  case "$record_type" in
    DEFAULT)
      DEFAULT_PORT="$field1"
      ;;
    STATUS)
      STATUS_ROWS+=("$field1"$'\t'"$field2"$'\t'"$field3"$'\t'"$field4"$'\t'"$field5"$'\t'"$field6")
      if [ "$field6" = "1" ]; then
        DISCOVERY_PORTS+=("$field3")
      fi
      ;;
    HOST)
      DISCOVERY_HOSTS+=("$field1")
      ;;
    LOCAL_HOST)
      LOCAL_PROBE_HOSTS+=("$field1")
      ;;
    STATUS_PROBE_HOST)
      STATUS_PROBE_HOST="$field1"
      ;;
    STATUS_DISPLAY_HOST)
      STATUS_DISPLAY_HOST="$field1"
      ;;
  esac
done <<< "$PORT_CONFIG_DATA"

if [ -n "$PORT_OVERRIDE" ]; then
  if ! validate_port "$PORT_OVERRIDE"; then
    echo "Invalid port: $PORT_OVERRIDE"
    echo "Expected a numeric TCP port between 1 and 65535."
    exit 1
  fi
  DEFAULT_PORT="$PORT_OVERRIDE"
  DISCOVERY_PORTS=("$PORT_OVERRIDE")
fi

# Function to check if a port is open
check_port() {
  local host=$1
  local port=$2

  python3 - "$host" "$port" <<'PY' > /dev/null 2>&1
import socket
import sys

host = sys.argv[1]
port = int(sys.argv[2])

try:
    with socket.create_connection((host, port), timeout=1.5):
        sys.exit(0)
except OSError:
    sys.exit(1)
PY
}

# Function to check if server is responding
check_server() {
  local url=$1
  curl -s --max-time 2 "$url/health" > /dev/null 2>&1
}

custom_port_is_configured() {
  local port=$1
  local row
  for row in "${STATUS_ROWS[@]}"; do
    IFS=$'\t' read -r _ _ row_port _ _ _ <<< "$row"
    if [ "$row_port" = "$port" ]; then
      return 0
    fi
  done
  return 1
}

print_port_status_lines() {
  local row
  echo "Configured local ports:"
  for row in "${STATUS_ROWS[@]}"; do
    IFS=$'\t' read -r _ label port _ kind _ <<< "$row"
    local status="closed"
    if check_port "$STATUS_PROBE_HOST" "$port"; then
      status="open"
      if check_server "http://$STATUS_PROBE_HOST:$port"; then
        status="healthy"
      else
        status="open/no-health"
      fi
    fi
    echo "  - $label: $STATUS_DISPLAY_HOST:$port [$kind] $status"
  done

  if [ -n "$PORT_OVERRIDE" ] && ! custom_port_is_configured "$PORT_OVERRIDE"; then
    local override_status="closed"
    if check_port "$STATUS_PROBE_HOST" "$PORT_OVERRIDE"; then
      override_status="open"
      if check_server "http://$STATUS_PROBE_HOST:$PORT_OVERRIDE"; then
        override_status="healthy"
      else
        override_status="open/no-health"
      fi
    fi
    echo "  - Custom Port: $STATUS_DISPLAY_HOST:$PORT_OVERRIDE [override] $override_status"
  fi
}

discover_server() {
  local host
  local port
  for host in "${DISCOVERY_HOSTS[@]}"; do
    for port in "${DISCOVERY_PORTS[@]}"; do
      if check_port "$host" "$port" && check_server "http://$host:$port"; then
        echo "http://$host:$port"
        return 0
      fi
    done
  done
  return 1
}

# Determine server URL
if [ -z "$SERVER_URL" ]; then
  echo "Checking for OpenCode server..."
  print_port_status_lines

  for host in "${LOCAL_PROBE_HOSTS[@]}"; do
    for port in "${DISCOVERY_PORTS[@]}"; do
      if check_port "$host" "$port" && check_server "http://$host:$port"; then
        SERVER_URL="http://$host:$port"
        DEFAULT_PORT="$port"
        echo "Found server at $host:$port"
        break 2
      fi
    done
  done

  if [ -z "$SERVER_URL" ]; then
    echo "Trying configured network discovery..."
    DISCOVERED_URL=$(discover_server)
    if [ -n "$DISCOVERED_URL" ]; then
      SERVER_URL="$DISCOVERED_URL"
      echo "Found server via network discovery: $SERVER_URL"
    fi
  fi
fi

# Final check
if [ -z "$SERVER_URL" ]; then
  if [ -n "$PORT_OVERRIDE" ]; then
    echo "No OpenCode server found on port $DEFAULT_PORT"
  else
    echo "No OpenCode server found on configured ports"
  fi
  echo "Please start the server with: npx ts-node prototype-server.ts"
  echo "Or connect to a remote server with: $0 --url http://hostname:PORT"
  exit 1
fi

# Set API key from environment or use placeholder
export OPENAI_API_KEY=${OPENAI_API_KEY:-"YOUR_API_KEY_HERE"}

# Build session argument
SESSION_ARG=""
if [ -n "$SESSION_ID" ]; then
  SESSION_ARG="-s $SESSION_ID"
fi

echo "Connecting to $SERVER_URL..."

npx -y -p opencode-ai opencode $SESSION_ARG "${REMAINING_ARGS[@]}"
