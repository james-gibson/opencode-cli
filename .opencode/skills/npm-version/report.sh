#!/bin/bash
# Full version report for a package - installed, latest, wanted

PACKAGE="${1:-}"

if [[ -z "$PACKAGE" ]]; then
  echo '{"error": "Usage: report.sh <package-name>"}'
  exit 1
fi

# Get latest version from npm
LATEST=$(npm view "$PACKAGE" version 2>/dev/null)

if [[ -z "$LATEST" ]]; then
  echo "{\"error\": \"Package not found in npm registry: $PACKAGE\"}"
  exit 1
fi

# Check if installed
INSTALLED=""
WANTED=""
LOCATION=""
IS_OUTDATED=false
IS_MAJOR_OUTDATED=false

if [[ -d "node_modules/$PACKAGE" ]]; then
  INSTALLED=$(node -p "require('./node_modules/$PACKAGE/package.json').version" 2>/dev/null)
  LOCATION="node_modules/$PACKAGE/package.json"
  
  # Get wanted version from npm
  WANTED=$(npm view "$PACKAGE" version 2>/dev/null)
  
  # Determine if outdated
  if [[ -n "$INSTALLED" && "$INSTALLED" != "$LATEST" ]]; then
    IS_OUTDATED=true
    
    # Check if major version changed
    INSTALLED_MAJOR=$(echo "$INSTALLED" | cut -d. -f1)
    LATEST_MAJOR=$(echo "$LATEST" | cut -d. -f1)
    
    if [[ "$INSTALLED_MAJOR" != "$LATEST_MAJOR" ]]; then
      IS_MAJOR_OUTDATED=true
    fi
  fi
fi

# Calculate diff
WANTED_LATEST_DIFF=""
if [[ -n "$WANTED" && -n "$LATEST" ]]; then
  WANTED_LATEST_DIFF=$(npm view "$PACKAGE@$WANTED" version 2>/dev/null | head -1)
  if [[ "$WANTED_LATEST_DIFF" == "$LATEST" ]]; then
    WANTED_LATEST_DIFF="0.0.0"
  else
    WANTED_LATEST_DIFF=$(echo "$LATEST $WANTED" | awk '{print $1" - "$2}')
  fi
fi

echo "{
  \"command\": \"report\",
  \"package\": \"$PACKAGE\",
  \"installed\": $([ -n "$INSTALLED" ] && echo "\"$INSTALLED\"" || echo "null"),
  \"wanted\": $([ -n "$WANTED" ] && echo "\"$WANTED\"" || echo "null"),
  \"latest\": \"$LATEST\",
  \"wantedLatestDiff\": $([ -n "$WANTED_LATEST_DIFF" ] && echo "\"$WANTED_LATEST_DIFF\"" || echo "null"),
  \"isOutdated\": $IS_OUTDATED,
  \"isMajorOutdated\": $IS_MAJOR_OUTDATED,
  \"location\": $([ -n "$LOCATION" ] && echo "\"$LOCATION\"" || echo "null"),
  \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
}"
