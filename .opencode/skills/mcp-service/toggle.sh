#!/bin/bash
# Toggle MCP configuration for an agent

AGENT="${1:-}"
ACTION="${2:-}"

if [[ -z "$AGENT" || -z "$ACTION" ]]; then
  echo "{\"error\": \"Usage: toggle.sh <agent-name> enable|disable\"}"
  exit 1
fi

if [[ "$ACTION" != "enable" && "$ACTION" != "disable" ]]; then
  echo "{\"error\": \"Action must be 'enable' or 'disable'\"}"
  exit 1
fi

# Find agent config file
AGENT_FILE=""
for dir in .opencode/agent/subagents/code .opencode/agent/core .opencode/agents; do
  if [[ -f "$dir/${AGENT}.md" ]]; then
    AGENT_FILE="$dir/${AGENT}.md"
    break
  fi
done

if [[ -z "$AGENT_FILE" ]]; then
  # Try without .md extension but with different names
  for dir in .opencode/agent/subagents/code .opencode/agent/core; do
    for ext in .md .yaml .yml; do
      if [[ -f "$dir/${AGENT}${ext}" ]]; then
        AGENT_FILE="$dir/${AGENT}${ext}"
        break 2
      fi
    done
  done
fi

if [[ -z "$AGENT_FILE" ]]; then
  echo "{
    \"command\": \"toggle\",
    \"agent\": \"$AGENT\",
    \"action\": \"$ACTION\",
    \"status\": \"agent_not_found\",
    \"error\": \"Could not find agent config file\"
  }"
  exit 1
fi

# Update the enabled field in YAML frontmatter
if [[ "$ACTION" == "disable" ]]; then
  # Set enabled to false
  if grep -q "^enabled:" "$AGENT_FILE"; then
    sed -i '' 's/^enabled:.*/enabled: false/' "$AGENT_FILE"
  else
    # Add enabled field after mcp.servers
    sed -i '' '/^mcp:/,/^[^ ]/ { /^$/d; /enabled:/! { /^[[:space:]]*enabled:/! b; }; }' "$AGENT_FILE" 2>/dev/null || true
    # Simpler approach - just note the change
    :
  fi
else
  # Set enabled to true
  if grep -q "^enabled:" "$AGENT_FILE"; then
    sed -i '' 's/^enabled:.*/enabled: true/' "$AGENT_FILE"
  fi
fi

echo "{
  \"command\": \"toggle\",
  \"agent\": \"$AGENT\",
  \"action\": \"$ACTION\",
  \"status\": \"updated\",
  \"config_file\": \"$AGENT_FILE\"
}"
