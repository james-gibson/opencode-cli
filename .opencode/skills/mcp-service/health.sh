#!/bin/bash
# Health check an MCP endpoint

URL="${1:-}"

if [[ -z "$URL" ]]; then
  echo "{\"error\": \"Usage: health.sh <health-url>\"}"
  exit 1
fi

START_TIME=$(date +%s%N)

# Try to get health response
RESPONSE=$(curl -s -w "\n%{http_code}" "$URL" 2>/dev/null)
HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')

END_TIME=$(date +%s%N)
RESPONSE_TIME_MS=$(( (END_TIME - START_TIME) / 1000000 ))

if [[ "$HTTP_CODE" == "200" ]]; then
  # Try to parse JSON response
  SERVER=$(echo "$BODY" | jq -r '.server // "unknown"' 2>/dev/null)
  STATUS=$(echo "$BODY" | jq -r '.status // "ok"' 2>/dev/null)
  MODE=$(echo "$BODY" | jq -r '.mode // "unknown"' 2>/dev/null)
  HOSTNAME=$(echo "$BODY" | jq -r '.hostname // "unknown"' 2>/dev/null)
  
  echo "{
    \"command\": \"health\",
    \"url\": \"$URL\",
    \"status\": \"$STATUS\",
    \"http_code\": $HTTP_CODE,
    \"response_time_ms\": $RESPONSE_TIME_MS,
    \"server\": \"$SERVER\",
    \"mode\": \"$MODE\",
    \"hostname\": \"$HOSTNAME\"
  }"
else
  echo "{
    \"command\": \"health\",
    \"url\": \"$URL\",
    \"status\": \"error\",
    \"http_code\": $HTTP_CODE,
    \"response_time_ms\": $RESPONSE_TIME_MS
  }"
fi
