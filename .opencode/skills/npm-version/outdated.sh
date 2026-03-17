#!/bin/bash
# List all outdated packages in the current project

# Check if node_modules exists
if [[ ! -d "node_modules" ]]; then
  echo '{"error": "No node_modules directory found", "hint": "Run npm install first"}'
  exit 1
fi

# Use npm outdated to get list
OUTDATED=$(npm outdated --json 2>/dev/null)

if [[ -z "$OUTDATED" ]] || [[ "$OUTDATED" == "null" ]]; then
  echo "{
  \"command\": \"outdated\",
  \"outdated\": [],
  \"count\": 0,
  \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
}"
  exit 0
fi

# Parse the JSON output into an array
echo "$OUTDATED" | jq -r '
  to_entries[] | 
  {
    "package": .key,
    "current": .value.current,
    "wanted": .value.wanted,
    "latest": .value.latest,
    "location": .value.location
  }
' | jq -s '
  {
    "command": "outdated",
    "outdated": .,
    "count": length,
    "timestamp": now | strftime("%Y-%m-%dT%H:%MZ")
  }
'
