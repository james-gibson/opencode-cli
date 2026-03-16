---
name: registry-management
description: CRUD operations for managing agents, subagents, skills, and their registry entries
version: 1.0.0
author: opencode
type: skill
category: infrastructure
tags:
  - registry
  - agents
  - skills
  - crud
  - management
---

# Registry Management Skill

> **Purpose**: Manage agents, subagents, skills, and their registry entries with full CRUD operations and runtime composition.

---

## What I Do

I provide a command-line interface for managing OpenCode agent and skill definitions:

- **Agent Management** - Add, list, show, edit, remove agents
- **Skill Management** - Add, list, show, remove skills  
- **Composition** - Combine agents at runtime with `--with` flags
- **Registry Sync** - Keep registry.json in sync with .md files

---

## How to Use Me

### Quick Start

```bash
# List all agents
bash .opencode/skills/registry/router.sh agent list

# List all skills
bash .opencode/skills/registry/router.sh skill list

# Compose agents
bash .opencode/skills/registry/router.sh compose coder --with tester --with reviewer
```

### Command Reference

| Command | Description |
|---------|-------------|
| `agent list` | List all agents |
| `agent show <name>` | Show agent definition |
| `agent add <name> --category <cat>` | Add new agent |
| `agent edit <name>` | Edit in $EDITOR |
| `agent remove <name>` | Remove agent |
| `skill list` | List all skills |
| `skill show <name>` | Show skill definition |
| `skill add <name>` | Add new skill |
| `skill remove <name>` | Remove skill |
| `compose <agent> --with <agent>` | Compose agents in memory |
| `compose <agent> --with <x> --save` | Compose and persist to disk |
| `compose` | List composed agents |
| `sync` | Sync registry.json with file system |
| `validate` | Validate registry integrity |

---

## Workflows

### 1. Agent Spec Management (Development)

**Add Agent:**
```bash
bash .opencode/skills/registry/router.sh agent add MyAgent --category development
```

Creates:
- `.opencode/agent/subagents/development/myagent.md`
- Registry entry in `registry.json`

**Edit Agent:**
```bash
bash .opencode/skills/registry/router.sh agent edit MyAgent
```

Opens the agent definition in `$EDITOR`.

**Remove Agent:**
```bash
bash .opencode/skills/registry/router.sh agent remove MyAgent
```

Removes:
- Agent file from `.opencode/agent/`
- Entry from `registry.json`

### 2. Runtime Composition

**In-Memory (Default):**
```bash
bash .opencode/skills/registry/router.sh compose coder --with tester --with reviewer
```

Creates: `.tmp/composed-agents/coder-with-tester-reviewer.md`

**Persist to Disk (GitOps):**
```bash
bash .opencode/skills/registry/router.sh compose coder --with tester --save
```

Creates: `.opencode/agent/composed/coder-with-tester.md`

**Custom Path (for task/backlog pre-loading):**
```bash
bash .opencode/skills/registry/router.sh compose coder --with tester --path .tmp/preload
```

### 3. Registry Sync

**Sync Files to Registry:**
```bash
bash .opencode/skills/registry/router.sh sync
```

Scans `.opencode/agent/` for .md files and adds missing entries to `registry.json`.

**Validate Registry:**
```bash
bash .opencode/skills/registry/router.sh validate
```

Checks that all paths in registry.json exist.

---

## Priority: CLI Overlay

When loading agents, the following priority order applies:

1. **Runtime Composition** (`.tmp/composed-agents/`)
2. **Local CLI** (`registry.json` + `.md` files)
3. **Remote Server** (read-only config from server)

Local CLI overrides remote; runtime composition overrides both.

---

## Templates

Templates are located in `.opencode/skills/registry/templates/`:

| Template | Purpose |
|----------|---------|
| `agent.yaml` | Full agent template with permissions |
| `subagent.yaml` | Subagent template (read-only by default) |
| `skill.yaml` | Skill template |

---

## Examples

### List All Agents
```bash
$ bash .opencode/skills/registry/router.sh agent list

📋 Agents:

  Coder Agent (agent:coder)
    Category: development
    Description: Primary coding agent for implementing features...
```

### Add New Agent
```bash
$ bash .opencode/skills/registry/router.sh agent add MyNewAgent --category development

✓ Created agent: .opencode/agent/subagents/development/my-new-agent.md
✓ Registered agent in registry.json
```

### Compose Agents
```bash
$ bash .opencode/skills/registry/router.sh compose coder --with tester --with reviewer

✓ Composed agent saved to: .tmp/composed-agents/coder-with-tester-reviewer.md
```

### Compose and Save
```bash
$ bash .opencode/skills/registry/router.sh compose coder --with tester --save

✓ Composed agent saved to: .opencode/agent/composed/coder-with-tester.md
✓ Registered composed agent in registry.json
```

### Sync Registry
```bash
$ bash .opencode/skills/registry/router.sh sync

🔄 Syncing registry with file system...

Found 15 agent files
➕ Adding: NewAgent

✅ Registry synced
```

---

## File Structure

```
.opencode/skills/registry/
├── SKILL.md              # This file
├── router.sh             # CLI router
├── scripts/
│   └── registry-cli.ts   # CRUD implementation
└── templates/
    ├── agent.yaml        # Agent template
    ├── subagent.yaml     # Subagent template
    └── skill.yaml       # Skill template
```

---

## Notes

- **Bidirectional Sync**: Registry syncs both ways - add/edit files updates registry, CLI operations update both files and registry
- **Validation**: Always runs validation on add/edit to ensure integrity
- **Templates**: Use templates for consistency, but you can also copy existing agent files
- **Composition**: Composed agents merge dependencies but don't merge rules - they're combined in the output file
