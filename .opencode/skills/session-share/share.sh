#!/bin/bash
# Generate shareable session join links
# Tries remote server first, falls back to local config

SERVER_URL="${1:-http://192.168.1.30:7000}"
SESSION_ID="${2:-}"
REMOTE_FAILED=false

CONFIG_FILE=".opencode/config.json"

# Try to fetch sessions from remote server first
REMOTE_SESSIONS=$(curl -s --max-time 3 "$SERVER_URL/sessions" 2>/dev/null)

if [[ -n "$REMOTE_SESSIONS" ]]; then
  # Parse remote sessions
  SESSIONS_COUNT=$(echo "$REMOTE_SESSIONS" | jq '.sessions | length' 2>/dev/null)
  
  if [[ "$SESSIONS_COUNT" != "0" && "$SESSIONS_COUNT" != "null" ]]; then
    # Use remote sessions
    SESSION_DATA=$(echo "$REMOTE_SESSIONS" | jq '.sessions')
    SOURCE="remote"
  else
    REMOTE_FAILED=true
  fi
fi

# Fall back to local config if remote failed or returned nothing
if [[ -z "$SESSION_DATA" || "$REMOTE_FAILED" == "true" ]]; then
  if [[ ! -f "$CONFIG_FILE" ]]; then
    echo "{\"error\": \"Config file not found\", \"hint\": \"Run prototype server first\"}"
    exit 1
  fi
  
  SESSIONS_COUNT=$(jq '.sessions | length' "$CONFIG_FILE" 2>/dev/null)
  
  if [[ "$SESSIONS_COUNT" == "0" || -z "$SESSIONS_COUNT" ]]; then
    echo "{\"command\": \"share\", \"error\": \"No sessions found\", \"source\": \"local\"}"
    exit 1
  fi
  
  # Use local config
  SESSION_DATA=$(jq '.sessions' "$CONFIG_FILE" 2>/dev/null)
  SOURCE="local"
fi

# Filter by session ID if provided
if [[ -n "$SESSION_ID" ]]; then
  FILTERED=$(echo "$SESSION_DATA" | jq --arg id "$SESSION_ID" '.[] | select(.id == $id)')
  
  if [[ -z "$FILTERED" || "$FILTERED" == "null" ]]; then
    AVAILABLE=$(echo "$SESSION_DATA" | jq -r '.[].id' 2>/dev/null | tr '\n' ',' | sed 's/,$//')
    echo "{\"command\": \"share\", \"error\": \"Session not found\", \"session_id\": \"$SESSION_ID\", \"available\": \"$AVAILABLE\", \"source\": \"$SOURCE\"}"
    exit 1
  fi
  
  SELECTED_SESSION="$FILTERED"
else
  # Get most recent session
  SELECTED_SESSION=$(echo "$SESSION_DATA" | jq '.[-1]')
fi

# Extract session info
ID=$(echo "$SELECTED_SESSION" | jq -r '.id')
TITLE=$(echo "$SELECTED_SESSION" | jq -r '.title')
PROJECT=$(echo "$SELECTED_SESSION" | jq -r '.projectId // .project // "unknown"')

JOIN_CMD="./cli.sh --url $SERVER_URL --session $ID"
JOIN_LINK="$SERVER_URL/join/$ID"

# Output JSON
echo "{
  \"command\": \"share\",
  \"session\": {
    \"id\": \"$ID\",
    \"title\": \"$TITLE\",
    \"project\": \"$PROJECT\"
  },
  \"server_url\": \"$SERVER_URL\",
  \"join_command\": \"$JOIN_CMD\",
  \"join_link\": \"$JOIN_LINK\",
  \"source\": \"$SOURCE\"
}"

# Human-readable output
echo ""
echo "=== Share Session ==="
echo ""
echo "Session: $TITLE"
echo "Session ID: $ID"
echo "Project: $PROJECT"
echo "Source: $SOURCE"
echo ""
echo "--- Join Commands ---"
echo ""
echo "To join from another machine:"
echo "  $JOIN_CMD"
echo ""
echo "--- Quick Link ---"
echo ""
echo "  $JOIN_LINK"
