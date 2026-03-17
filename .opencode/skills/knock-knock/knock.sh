#!/bin/bash
#
# knock-knock.sh - Remote discovery via knock-knock joke protocol
#
# Usage:
#   bash .opencode/skills/knock-knock/knock.sh <remote-url> [format] [callback-url] [key]
#
# Arguments:
#   remote-url   - URL of the remote server (default: http://localhost:7000)
#   format       - Response format: gherkin or json (default: gherkin)
#   callback-url - URL for remote to POST response (optional)
#   key          - API key for authentication (optional)
#
# Examples:
#   bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000
#   bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 json
#   bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 gherkin http://localhost:7000
#   bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 json "" readonly-key
#   bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 json "" prod-debug-key
#

set -e

REMOTE="${1:-http://localhost:7000}"
FORMAT="${2:-gherkin}"
CALLBACK="${3:-}"
KEY="${4:-}"

# URL encode function
urlencode() {
  local string="$1"
  echo -n "$string" | sed 's/ /%20/g; s/!/%21/g; s/"/%22/g; s/#/%23/g; s/\$/%24/g; s/&/%26/g; s/'\''/%27/g; s/(/%28/g; s/)/%29/g; s/\*/%2A/g; s/+/%2B/g; s/,/%2C/g; s/-/%2D/g; s/\./%2E/g; s/\//%2F/g; s/:/%3A/g; s/;/%3B/g; s/</%3C/g; s/=/%3E/g; s/?/%3F/g; s/@/%40/g; s/\[/%5B/g; s/\]/%5D/g; s/\\/%5C/g; s/\^/%5E/g; s/_/%5F/g; s/`/%60/g; s/{/%7B/g; s/}/%7D/g; s/|/%7C/g; s/~/%7E/g'
}

# Build query string
QUERY="format=${FORMAT}"
if [ -n "$CALLBACK" ]; then
  CALLBACK_ENCODED=$(urlencode "$CALLBACK")
  QUERY="${QUERY}&callback-url=${CALLBACK_ENCODED}"
fi
if [ -n "$KEY" ]; then
  QUERY="${QUERY}&key=${KEY}"
fi

echo "Knock knock"

# Step 1: Initiate knock - get "Who's there?"
RESP1=$(curl -s "${REMOTE}/knock-knock?${QUERY}")
echo "$RESP1"

# Step 2: "Who's there?" - respond with "Session link"
QUERY2="${QUERY}&who=Session+link"
RESP2=$(curl -s "${REMOTE}/knock-knock?${QUERY2}")
echo "Session link"
echo "$RESP2"

# Step 3: "Session link who?" - deliver punchline and get intro
SESSION_ID="sess_$(date +%s)"
QUERY3="${QUERY}&who=Session+link&punchline=Link-edy+link+link&session=${SESSION_ID}"
RESP3=$(curl -s "${REMOTE}/knock-knock?${QUERY3}")
echo "Link-edy link link!"
echo ""
echo "$RESP3"

echo ""
echo "Session ready: ${REMOTE}/join/${SESSION_ID}"
if [ -n "$KEY" ]; then
  echo "Key used: ${KEY}"
fi
