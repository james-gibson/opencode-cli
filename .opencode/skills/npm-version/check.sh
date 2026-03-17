#!/bin/bash
# Check installed version of an npm package

PACKAGE="${1:-}"

if [[ -z "$PACKAGE" ]]; then
  echo '{"error": "Usage: check.sh <package-name>"}'
  exit 1
fi

# Check if node_modules exists
if [[ ! -d "node_modules" ]]; then
  echo '{"error": "No node_modules directory found", "hint": "Run npm install first"}'
  exit 1
fi

# Check if package exists
if [[ -d "node_modules/$PACKAGE" ]]; then
  VERSION=$(node -p "require('./node_modules/$PACKAGE/package.json').version" 2>/dev/null)
  LOCATION="node_modules/$PACKAGE/package.json"
  
  if [[ -n "$VERSION" ]]; then
    echo "{
  \"command\": \"check\",
  \"package\": \"$PACKAGE\",
  \"installed\": \"$VERSION\",
  \"location\": \"$LOCATION\",
  \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
}"
    exit 0
  fi
fi

# Package not found in node_modules - try to get latest from npm
LATEST=$(npm view "$PACKAGE" version 2>/dev/null)

if [[ -n "$LATEST" ]]; then
  echo "{
  \"command\": \"check\",
  \"package\": \"$PACKAGE\",
  \"installed\": null,
  \"latest\": \"$LATEST\",
  \"status\": \"not_installed\",
  \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
}"
  exit 0
fi

echo "{\"error\": \"Package not found: $PACKAGE\"}"
exit 1
