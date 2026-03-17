#!/bin/bash
# Check latest available version of an npm package

PACKAGE="${1:-}"

if [[ -z "$PACKAGE" ]]; then
  echo '{"error": "Usage: latest.sh <package-name>"}'
  exit 1
fi

# Get latest version from npm
LATEST=$(npm view "$PACKAGE" version 2>/dev/null)

if [[ -n "$LATEST" ]]; then
  # Also get description
  DESC=$(npm view "$PACKAGE" description 2>/dev/null | head -c 200)
  
  echo "{
  \"command\": \"latest\",
  \"package\": \"$PACKAGE\",
  \"latest\": \"$LATEST\",
  \"description\": \"$DESC\",
  \"registry\": \"https://registry.npmjs.org\",
  \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
}"
  exit 0
fi

echo "{\"error\": \"Package not found in npm registry: $PACKAGE\"}"
exit 1
