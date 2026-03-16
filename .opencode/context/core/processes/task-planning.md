<!-- Context: core/processes | Priority: high | Version: 1.0 | Updated: 2026-03-16 -->

# Task Planning Standards

**Purpose**: Capture task planning preferences and patterns for consistent, executable task plans

**Source**: Learned from TV Episode Agent project (2026-03-16)

---

## Core Principles

### 1. Execution Required

Tasks are not complete until executed, not just created. A task plan must include:

- **How to run/verify** each subtask
- **Exit criteria** that prove completion
- **Execution commands** that can be run directly

### 2. Cleanup Mandatory

Every test or feature that creates artifacts requires explicit cleanup tasks:

- Temp files in `.tmp/`
- Composed agents in `.opencode/agent/composed/`
- Test agents created during test runs
- Generated scripts in configurable output directories

### 3. Explicit Subtask Structure

Every subtask must have four required fields:

| Field | Purpose |
|-------|---------|
| `exit_criteria` | What defines completion (verifiable condition) |
| `reference_files` | Files to reference for implementation |
| `context_files` | Standards/patterns to load |
| `execution_command` | How to run/verify the task |

---

## Test Cleanup Pattern

### What to Clean

| Artifact Type | Location | Example |
|---------------|----------|---------|
| Temp files | `.tmp/` | `.tmp/test-output.json` |
| Composed agents | `.opencode/agent/composed/` | `.opencode/agent/composed/test-agent-001/` |
| Test agents | `.opencode/agent/` (dynamic) | `test-episode-agent-*` |
| Generated scripts | Configurable output dir | `./scripts/generated/*` |

### Where to Clean From

- **Project root** for temp directories
- **`.opencode/agent/composed/`** for composed agent definitions
- **Any dynamically created agent directories**

### How to Verify Cleanup

1. List contents of cleanup directories
2. Confirm expected files/directories are removed
3. Run cleanup verification command

---

## Template for Future Task Plans

```markdown
# Task Plan: {Feature Name}

## Overview
{1-2 sentence description}

## Subtasks

### 1. {Subtask Name}
- **Description**: {What this subtask does}
- **exit_criteria**: {Verification condition}
- **reference_files**: 
  - `{file1}`
  - `{file2}`
- **context_files**:
  - `../standards/{standard1}.md`
  - `../workflows/{workflow1}.md`
- **execution_command**: `{command to run}`

### 2. {Subtask Name}
- **Description**: {What this subtask does}
- **exit_criteria**: {Verification condition}
- **reference_files**: 
  - `{file1}`
- **context_files**:
  - `{context file}`
- **execution_command**: `{command to run}`

### N. Cleanup: {Cleanup Task Name}
- **Description**: Remove test artifacts
- **exit_criteria**: Directory is empty or contains only expected files
- **reference_files**:
  - `{artifact locations}`
- **context_files**:
  - `task-planning.md` (this file)
- **execution_command**: `{cleanup command}`
```

---

## Example: Test Feature with Cleanup

```markdown
# Task Plan: Episode Parsing Feature

## Overview
Parse TV episode filenames to extract show, season, episode

## Subtasks

### 1. Implement Parser
- **Description**: Create episode parser function
- **exit_criteria**: Parser correctly handles "Show S01E05" format
- **reference_files**: 
  - `src/parser.ts`
  - `test/fixtures/episodes.txt`
- **context_files**:
  - `../standards/code-quality.md`
- **execution_command**: `npx ts-node test/parser.test.ts`

### 2. Create Test Agent
- **Description**: Build test agent to validate parser
- **exit_criteria**: Agent responds to parsing queries
- **reference_files**: 
  - `.opencode/agent/template.json`
- **context_files**:
  - `../../openagents-repo/core-concepts/agents.md`
- **execution_command**: `npx opencode test --agent test-parser`

### 3. Run Integration Tests
- **Description**: Test parser with real episode data
- **exit_criteria**: All 50 test cases pass
- **reference_files**: 
  - `test/fixtures/episodes.txt`
- **context_files**:
  - `../standards/test-coverage.md`
- **execution_command**: `npx ts-node test/integration.ts`

### 4. Cleanup Test Artifacts
- **Description**: Remove temp files and test agents
- **exit_criteria**: 
  - `.tmp/` is empty
  - No `test-parser-*` agents in `.opencode/agent/composed/`
- **reference_files**:
  - `.tmp/`
  - `.opencode/agent/composed/`
- **context_files**:
  - `task-planning.md` (this file)
- **execution_command**: `rm -rf .tmp/* && rm -rf .opencode/agent/composed/test-*`
```

---

## When to Use .tmp/tasks vs backlog.md

### .tmp/tasks/ (Development)
- Active task files during implementation
- Subtasks created by TaskManager
- Files that may change frequently
- Not committed to git (in .gitignore)
- Use when: Working on tasks locally, tasks in progress

### backlog.md (Team Tracking)
- Tasks that need team visibility
- Long-term tracking
- Cross-project coordination
- Use when: Tasks are "ready" (not in progress), need team visibility

### Sync Flow
1. Create tasks in `.tmp/tasks/` (development)
2. Run `bash .opencode/skills/task-management/router.sh sync` when ready for team visibility
3. Tasks appear in backlog.md with reference (backlog_ref)

---

## Related Files

- `../workflows/feature-breakdown.md` - Task breakdown basics
- `../task-management/standards/task-schema.md` - Task definition schema
- `../task-management/storage-patterns.md` - Storage patterns (.tmp/tasks vs backlog.md)
- `../standards/test-coverage.md` - Testing standards
