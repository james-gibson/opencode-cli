<!-- Project Overview -->
---
pickles:
  - pickle-rick
  - a3k4h7c8-cli-status
  - a5m6i9d0-file-discovery
  - b7n0j2e1-config-wiring
  - c8o1k3f2-session-create
  - d9p2l4g3-local-server
  - e0q3m5h4-skill-registry
skills:
  - task-management
---
# OpenCode CLI - Agent Task Management System

## Project Overview

OpenCode CLI is a TypeScript-based tool that manages OpenCode local/remote servers and various agents with different personalities. It provides configuration management, registry tracking, and validation capabilities.

---

## Elevator Pitch

> "So there's this tool I built called OpenCode CLI. It's basically a CLI for managing OpenCode servers and orchestrating agents with different personalities - you know, like a Coder agent that's direct and code-first, a Reviewer who's security-focused, a Tester who lives for TDD. Each agent has its own skill set and personality baked in."
>
> "The real magic is how it manages projects. You point it at a codebase and it tracks everything - your servers, your sessions, your MCP configurations. It's got a registry system so every component is discoverable, and there's this skill system where agents can pull in capabilities like task management or Context7 for fetching docs."
>
> "What I'm really excited about lately is the pickle system. It's a Gherkin-based feature specification format - you write your feature in plain English with scenarios, and it auto-generates test stubs. Think of it like BDD meets feature flags meets living documentation. Super useful for tracking what features you're building and validating them."
>
> "The use case is if you're running an agentic workflow and want to coordinate multiple agents across projects, or if you want a standardized way to manage your OpenCode setup. It's extensible too - you can plug in new skills, new agents, new commands."

---

## Architecture

### Core Components

| Component | Path | Purpose |
|-----------|------|---------|
| Config Manager | `src/config-manager.ts` | Manages projects, servers, sessions, MCP configurations |
| Port Config | `src/port-config.ts` + `src/port-config.json` | Single source of truth for server/MCP/auxiliary ports, health paths and discovery order |
| Runtime Servers | `src/runtime/` | Prototype server, MCP wrapper, control MCP and echo server implementations |
| Demo Script | `scripts/demo-config-manager.ts` | Demonstrates config at 5 complexity levels |
| Validation Script | `scripts/validate-repo.ts` | Validates repository consistency |
| Registry | `.opencode/registry.json` | Central component registry |
| Agent Definitions | `.opencode/agent/` | Agent personality/behavior definitions |
| Command Definitions | `.opencode/command/` | CLI command definitions |
| Skills | `.opencode/skills/` | Reusable skill modules |

---

## Config Manager (`src/config-manager.ts`)

TypeScript configuration management system with full type safety and self-update capability.

### Interfaces

```typescript
// Core configuration types
interface OpenCodeConfig {
  version: string;
  projects: Project[];
  servers: Server[];
  sessions: Session[];
  mcp: MCPConfig;
}

interface Project {
  name: string;
  path: string;
  type: 'code' | 'docs' | 'tests' | 'hybrid';
  lastOpened: string;
}

interface Server {
  name: string;
  url: string;
  status: 'running' | 'stopped' | 'error';
  type: 'local' | 'remote';
}

interface Session {
  id: string;
  project: string;
  startTime: string;
  context: string[];
  agents: string[];
}

interface MCPConfig {
  servers: MCPServer[];
  tools: MCPTool[];
}

interface MCPServer {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
}

interface MCPTool {
  name: string;
  server: string;
  enabled: boolean;
}
```

### Features

- JSON file storage in `.opencode/config.json`
- Project tracking with types (code/docs/tests/hybrid)
- Server management (local/remote)
- Session management with context and agent tracking
- MCP server configuration

---

## Registry System (`.opencode/registry.json`)

Central component registry tracking all OpenCode entities.

### Registered Components

#### Agents (8)

| Agent | Personality | Skills | Purpose |
|-------|-------------|--------|---------|
| Coder | Direct, efficient, code-first | typescript, react, node | Code implementation |
| Reviewer | Thorough, security-focused | security, performance, patterns | Code review |
| Tester | Quality-focused, TDD | testing, mocking, coverage | Test authoring |
| Explorer | Curious, pattern-finding | search, analysis, discovery | Codebase exploration |
| DocWriter | Clear, concise | documentation, examples | Documentation |
| Builder | Practical, build-focused | build, deployment, ci | Build validation |
| ContextScout | Discovery-focused | context, patterns, standards | Context file discovery |
| ExternalScout | Research-focused | research, docs, verification | External documentation |

#### Skills (2)

| Skill | Purpose |
|-------|---------|
| context7 | Retrieve up-to-date documentation via Context7 API |
| task-management | Task CLI for tracking subtasks with status/dependencies |

#### Commands (2)

| Command | Purpose |
|---------|---------|
| validate-repo | Validate repository consistency |
| demo-config | Run config manager demo |

#### Contexts (11)

Core context files for standards, workflows, and templates.

#### Profiles (4)

| Profile | Description |
|---------|-------------|
| essential | Minimal setup |
| developer | Common developer tools |
| full | Complete feature set |
| advanced | Expert-level features |

---

## Validation Script (`scripts/validate-repo.ts`)

Comprehensive validation checking:

### Validation Checks

1. **Registry JSON Syntax** - Valid JSON structure
2. **Component Definitions** - All required fields present
3. **File Existence** - Implementation files exist
4. **Profile References** - Profiles properly defined
5. **Categories** - Valid category assignments
6. **Context File Structure** - Context files properly formatted
7. **Dependencies** - Required dependencies satisfied
8. **Agent Personality/Skills** - Agents have personality & skills fields

### Current Validation Status

- **Errors**: 8 (missing agent implementation files - expected)
- **Warnings**: 159 (unregistered context files)

---

## Agent Definitions (`.opencode/agent/`)

Contains 13 agent definitions organized in:

- `core/` - Core agent definitions (OpenAgent, etc.)
- `subagents/` - Specialized subagents (ContextScout, ExternalScout, etc.)

Each agent definition includes:
- Personality traits (style, communication, focus)
- Skills array
- Capabilities and limitations

---

## Command Definitions (`.opencode/command/`)

Contains 9 command definitions for CLI operations.

---

## Skills (`.opencode/skills/`)

Reusable skill modules:

- **context7** - Documentation retrieval via Context7 API
- **task-management** - Task breakdown and tracking CLI

---

## Demo Configs (`.opencode/demo-configs/`)

Generated demo configurations at 5 complexity levels:

1. **Minimal** - Single project, no servers
2. **Basic** - Single project with local server
3. **Standard** - Multiple projects, local + remote servers
4. **Advanced** - Complex sessions, MCP config
5. **Enterprise** - Full-featured multi-project setup

Plus 3 variations testing edge cases.

---

## Usage

### Config Manager

```typescript
import { ConfigManager } from './src/config-manager';

const cm = new ConfigManager();
const config = cm.load();

// Work with projects, servers, sessions, MCP config
cm.save(config);
```

### Validation

```bash
npx ts-node scripts/validate-repo.ts
```

### Demo

```bash
npx ts-node scripts/demo-config-manager.ts
```

---

## Task Management: Two Distinct Concepts

This section clarifies the difference between managing work **on this project** versus what **OpenCode CLI itself** provides.

### 1. This Project's Task Management (Development of OpenCode CLI)

This opencode-cli project uses **Backlog.md CLI** to track development tasks for building the CLI tool itself.

**Why Backlog.md?** 
- This is a developer tool project, not a backlog management product
- Backlog.md provides CLI-based task tracking with metadata (descriptions, acceptance criteria, labels, priorities)
- Clean integration with development workflow

**Usage:**

```bash
# Create tasks for this project
backlog task create "Task Title" -d "Description" --ac "Acceptance criterion" -l label1,label2 --priority high

# Or using npx if not installed globally
npx backlog task create "Task Title" -d "Description" --ac "Acceptance criterion" -l label1,label2 --priority high
```

**What uses Backlog.md:**
- Agent development for OpenCode CLI
- MCP server improvements
- Skills and plugins updates
- Any work on this repository

> **Important:** All task file changes must go through the CLI commands. Do NOT create or edit backlog task files manually.

> **⚠️ Limitation:** The Backlog.md CLI has a known issue where using the `-p PARENT` flag with the same parent ID multiple times causes earlier tasks to be overwritten. Only one task file per parent ID is preserved. **Workaround:** Create tasks without parent flags for multiple related tasks, or use different parent IDs for each task.

### Completed Phase 1 Tasks

The following tasks were completed in the initial development phase:

| Task ID | Description |
|---------|-------------|
| OCD-1 | Setup staging server |
| OCD-2 | Setup dev server |
| OCD-3 | Implement MCP wrapper |
| OCD-4 | Dynamic MCP registration and monitoring |
| OCD-8 | Dynamic Skill Validation Before Full Integration |
| OCD-10 | Validate skill interfaces before registration |
| OCD-11 | Handle errors gracefully without breaking MCP |
| OCD-12 | Add try-catch around skill loading |
| OCD-13 | Implement try-catch in discoverSkills |

### Current Task Backlog

Current active tasks (as of 2026-03-16):

| Priority | Task | Description |
|----------|------|-------------|
| CRITICAL | CLI status | Add status command for instance info & connectivity |
| CRITICAL | Project files | Implement file tree walking with gitignore support |
| HIGH | Config wiring | Wire config-manager to CLI |
| MEDIUM | Local server | Launch local OpenCode server instances |
| MEDIUM | Session create | Add create-session command |
| LOW | Skill registry | Connect skills system to registry |

---

### 2. What OpenCode CLI Does (Agentic Project Interactions)

OpenCode CLI is **NOT** a backlog management tool. Instead, it provides:

| Capability | Description |
|------------|-------------|
| **Server Management** | Manage local/remote OpenCode servers |
| **Agent Orchestration** | Coordinate multiple agents with different personalities |
| **Session Tracking** | Track active sessions with context and agent state |
| **MCP Integration** | Configure Model Context Protocol servers and tools |
| **Project Context** | Load project-specific standards and patterns |
| **Interconnection** | Connect with other OpenCode CLI instances |
| **Skill Exposure** | Expose capabilities for shared use across instances |

**Distributed & Interconnected:**

OpenCode CLI instances interconnect to form a network:

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  OpenCode CLI  │────▶│  OpenCode CLI  │────▶│  OpenCode CLI  │
│  (Project A)    │◀────│  (Orchestrator) │◀────│  (Project B)   │
│  - Coder       │     │  - Coordinates │     │  - Reviewer    │
│  - Tester      │     │  - Routes tasks│     │  - DocWriter   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                                               │
        │            ┌─────────────────┐               │
        └───────────▶│  OpenCode CLI  │◀──────────────┘
                     │  (Project C)    │
                     │  - Explorer     │
                     │  - Builder      │
                     └─────────────────┘
```

**Shared Skills:**
- Skills are exposed and discoverable across instances
- Not all projects are equal - some have specialized capabilities
- An orchestration agent routes tasks to the right instance based on available skills
- Makes sense collectively: each instance contributes unique strengths

**Backlog.md Integration via Agents:**

When OpenCode CLI manages a project, it can configure agents to use **Backlog.md** for that project's task management. However:

- Each project managed by OpenCode CLI has its **own isolated backlog**
- Project A's backlog is completely separate from Project B's backlog
- Both are separate from **this project's backlog** (the opencode-cli development)

```
┌─────────────────────────────────────────────────────────────┐
│  This Project (opencode-cli development)                   │
│  → Own Backlog.md (we use CLI directly here)               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  OpenCode CLI (tool)                                        │
│  ├─ Project A → Own Backlog.md (via agent)                  │
│  ├─ Project B → Own Backlog.md (via agent)                  │
│  └─ Project C → Own Backlog.md (via agent)                  │
│       (each isolated, separate from each other)            │
└─────────────────────────────────────────────────────────────┘
```

The agents managed by OpenCode CLI can interact with Backlog.md (read tasks, update status, create items), but each project's backlog remains isolated.

---

### Summary

| Aspect | This Project | OpenCode CLI (the tool being built) |
|--------|---------------|-------------------------------------|
| **Purpose** | Build the OpenCode CLI tool | Manage servers + orchestrate agents |
| **Architecture** | Single project | Distributed network of interconnected instances |
| **Task Management** | Own isolated Backlog.md (direct CLI) | Configures agents to use Backlog.md per project |
| **Backlog Isolation** | N/A (single project) | Each managed project gets its own isolated backlog |
| **Skill Sharing** | N/A | Skills exposed and discoverable across instances |
| **Users** | Developers working on OpenCode CLI | End users running agentic workflows |

---

## File Structure

```
opencode-cli/
├── src/
│   ├── config-manager.ts      # Configuration management
│   ├── cli.ts                # CLI entry point
│   ├── port-config.ts        # Typed port/discovery config loader
│   ├── port-config.json      # Port registry (copied into dist at build)
│   └── runtime/              # Server + MCP runtime implementations
├── scripts/
│   ├── demo-config-manager.ts # Demo script
│   ├── validate-repo.ts      # Validation script
│   ├── check-context-deps.cjs # Context dependency analyzer
│   ├── copy-port-config.mjs  # Copies port-config.json next to compiled output
│   └── count-to-ten.sh       # Minimal script used by CLI integration tests
├── tests/
│   ├── cli/                  # cli.sh integration tests
│   ├── runtime/              # server/CLI runtime tests
│   └── integration/          # MCP bridge + skill aggregation features
├── .opencode/
│   ├── registry.json          # Component registry
│   ├── config.json           # Runtime config
│   ├── settings.json        # CLI settings
│   ├── agent/               # Agent definitions (13)
│   ├── command/              # Command definitions (9+)
│   ├── skills/              # Skills (context7, task-management)
│   ├── context/             # Context files (169)
│   ├── docs/                # Documentation
│   └── demo-configs/        # Demo outputs (8 files)
├── polyfill-fetch.mjs        # node-fetch polyfill for @opencode-ai/sdk (load first)
├── mcp-wrapper.ts            # Compatibility entrypoint for MCP wrapper
├── control-mcp-wrapper.ts    # Compatibility entrypoint for control MCP
├── prototype-server.ts       # Compatibility entrypoint for dev/staging server
├── cli.sh                   # Main CLI launcher
└── AGENTS.md                # This file
```

---

## Development Notes

- TypeScript with strict type checking (run `npx tsc --noEmit` to validate)
- JSON for all configuration storage
- Registry-based component tracking
- Profile-based feature organization
- Agent personality system for differentiated behavior
- Runtime implementations live under `src/runtime/`; root `.ts` files are compatibility entrypoints
- Ports and discovery hosts are declared once in `src/port-config.json`; import them from `src/port-config.ts` instead of hardcoding a port. `scripts/copy-port-config.mjs` copies the JSON beside the compiled output
- Integration tests live in `tests/`: `cli/` (shell launcher), `runtime/` (server lifecycle), and `integration/` (Gherkin features — `mcp-bridge`, `mcp-skill-aggregation`)
- `polyfill-fetch.mjs` must load before any `@opencode-ai/sdk` import; it installs `node-fetch` as `fetch`/`Headers`/`Request`/`Response`
- Commands registered in registry.json with executable scripts in `scripts/`
- TypeScript compilation validated - all errors fixed

## Key Scripts

| Script | Purpose |
|--------|---------|
| `cli.sh` | Main CLI launcher (sets working directory, API key) |
| `src/runtime/prototype-server.ts` | Development/staging server with MCP integration |
| `src/runtime/mcp-wrapper.ts` | MCP wrapper for per-project tool access |
| `src/runtime/control-mcp-wrapper.ts` | Control MCP for dynamic MCP registration |
| `scripts/validate-repo.ts` | Registry and repository validation |
| `scripts/demo-config-manager.ts` | Config manager demo |
| `scripts/check-context-deps.cjs` | Context dependency analyzer |
| `scripts/copy-port-config.mjs` | Copies `src/port-config.json` into `dist/` after compilation |
| `polyfill-fetch.mjs` | Preload shim that installs `node-fetch` as the global fetch stack |

## Running Commands

```bash
# Run the CLI
./cli.sh

# Type-check the project
npx tsc --noEmit

# Run validation
node scripts/validate-repo.ts

# Check context dependencies
node scripts/check-context-deps.cjs
```

---

## See Also

### Pickles (Feature Specifications)

| Pickle | Description | Status |
|--------|-------------|--------|
| [pickle-rick](pickles/pickle-rick.md) | Methodology reference | Active |
| [a3k4h7c8-cli-status](pickles/cli/a3k4h7c8-cli-status.pickle) | CLI status command | Active |
| [a5m6i9d0-file-discovery](pickles/cli/a5m6i9d0-file-discovery.pickle) | File tree walking | Draft |
| [b7n0j2e1-config-wiring](pickles/integration/b7n0j2e1-config-wiring.pickle) | Config manager integration | Draft |
| [c8o1k3f2-session-create](pickles/cli/c8o1k3f2-session-create.pickle) | Session management | Draft |
| [d9p2l4g3-local-server](pickles/server/d9p2l4g3-local-server.pickle) | Local server launch | Draft |
| [e0q3m5h4-skill-registry](pickles/skills/e0q3m5h4-skill-registry.pickle) | Skill registry integration | Draft |

### Pickled Notes (Historical Record)

| Note | Type | Description |
|------|------|-------------|
| [47e8a1b2-phase1-completion](pickled-notes/decisions/47e8a1b2-phase1-completion.md) | Decision | Phase 1 completed tasks |
| [69g0d3c4-backlog-limitation](pickled-notes/decisions/69g0d3c4-backlog-limitation.md) | Decision | Backlog CLI parent task limitation |
| [81i2f5a6-what-works-well](pickled-notes/lessons-learned/81i2f5a6-what-works-well.md) | Lesson | What works well |
| [92j3g6b7-maintainer-gotchas](pickled-notes/lessons-learned/92j3g6b7-maintainer-gotchas.md) | Lesson | Maintainer gotchas |

### Skills

- [task-management](.opencode/skills/task-management/SKILL.md) - Task CLI for tracking subtasks
- [context7](.opencode/skills/context7/SKILL.md) - Documentation retrieval via Context7 API
