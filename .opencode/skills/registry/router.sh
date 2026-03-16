#!/usr/bin/env bash
#############################################################################
# Registry Management Skill Router
# Routes to registry-cli.ts with proper path resolution and command handling
#############################################################################

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLI_SCRIPT="$SCRIPT_DIR/scripts/registry-cli.ts"

show_help() {
  cat << 'HELP'
📦 Registry Management Skill
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Manages agents, subagents, skills, and their registry entries with CRUD operations.

Usage: router.sh <command> [options]

AGENTS:
  agent list                       List all agents
  agent show <name>                Show agent definition
  agent add <name> [--category <cat>] [--template <template>]
  agent edit <name>                Edit in $EDITOR
  agent remove <name>              Remove agent

SKILLS:
  skill list                       List all skills
  skill show <name>                Show skill definition  
  skill add <name>                 Add new skill
  skill remove <name>              Remove skill

COMPOSITION:
  compose <agent> --with <agent1> --with <agent2>  Compose agents in memory
  compose <agent> --with <x> --save                 Compose and persist to disk
  compose <agent> --with <x> --path <dir>          Compose to custom path
  compose                          List composed agents

REGISTRY:
  sync                            Sync registry.json with file system
  validate                        Validate registry integrity

EXAMPLES:
  ./router.sh agent list
  ./router.sh agent add MyAgent --category development
  ./router.sh agent edit MyAgent
  ./router.sh agent remove MyAgent
  ./router.sh skill list
  ./router.sh skill add my-new-skill
  ./router.sh compose coder --with tester --with reviewer
  ./router.sh compose coder --with tester --save
  ./router.sh compose
  ./router.sh sync
  ./router.sh validate

For more info, see: .opencode/skills/registry/SKILL.md
HELP
}

if [ ! -f "$CLI_SCRIPT" ]; then
    echo "❌ Error: registry-cli.ts not found at $CLI_SCRIPT"
    exit 1
fi

find_project_root() {
    local dir
    dir="$(pwd)"
    while [ "$dir" != "/" ]; do
        if [ -d "$dir/.git" ] || [ -f "$dir/package.json" ]; then
            echo "$dir"
            return 0
        fi
        dir="$(dirname "$dir")"
    done
    pwd
    return 1
}

if [ "$1" = "help" ] || [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    show_help
    exit 0
fi

if [ $# -eq 0 ]; then
    show_help
    exit 0
fi

PROJECT_ROOT="$(find_project_root)"

cd "$PROJECT_ROOT" && npx ts-node "$CLI_SCRIPT" "$@"
