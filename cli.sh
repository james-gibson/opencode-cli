#!/bin/bash
# Get the directory where this script is located (resolve symlinks)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Set API key from environment or use placeholder
export OPENAI_API_KEY=${OPENAI_API_KEY:-"YOUR_API_KEY_HERE"}

npx -y -p opencode-ai opencode -s ses_3299d9aceffewmWXePdg74xgVX
