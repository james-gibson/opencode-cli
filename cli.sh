#!/bin/bash

# Get the directory where this script is located (resolve symlinks)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Default server configuration
DEFAULT_PORT=7001
SERVER_URL=""
SESSION_ID=""
REMAINING_ARGS=()

# Parse CLI arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --url)
      SERVER_URL="$2"
      shift 2
      ;;
    --session)
      SESSION_ID="$2"
      shift 2
      ;;
    --port)
      DEFAULT_PORT="$2"
      shift 2
      ;;
    *)
      REMAINING_ARGS+=("$1")
      shift
      ;;
  esac
done

# Function to check if a port is open
check_port() {
  local host=$1
  local port=$2
  timeout 2 bash -c "cat < /dev/null > /dev/tcp/$host/$port" 2>/dev/null
  return $?
}

# Function to check if server is responding
check_server() {
  local url=$1
  curl -s --max-time 2 "$url/health" > /dev/null 2>&1
  return $?
}

# Function to find server via mDNS/Avahi
discover_server() {
  # Try common mDNS hostnames
  local hosts=("opencode.local" "opencode-dev.local" "opencode-staging.local")
  
  for host in "${hosts[@]}"; do
    if check_port "$host" "$DEFAULT_PORT"; then
      echo "http://$host:$DEFAULT_PORT"
      return 0
    fi
  done
  
  return 1
}

# Determine server URL
if [ -z "$SERVER_URL" ]; then
  echo "Checking for OpenCode server on port $DEFAULT_PORT..."
  
  # First try localhost
  if check_port "localhost" "$DEFAULT_PORT"; then
    if check_server "http://localhost:$DEFAULT_PORT"; then
      SERVER_URL="http://localhost:$DEFAULT_PORT"
      echo "Found server at localhost:$DEFAULT_PORT"
    fi
  fi
  
  # If not found, try mDNS discovery
  if [ -z "$SERVER_URL" ]; then
    echo "Trying mDNS discovery..."
    DISCOVERED_URL=$(discover_server)
    if [ -n "$DISCOVERED_URL" ]; then
      SERVER_URL="$DISCOVERED_URL"
      echo "Found server via mDNS: $SERVER_URL"
    fi
  fi
fi

# Final check
if [ -z "$SERVER_URL" ]; then
  echo "No OpenCode server found on port $DEFAULT_PORT"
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
