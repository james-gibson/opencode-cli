---
title: Task Storage Patterns
description: When to use .tmp/tasks vs backlog.md
priority: high
---

# Task Storage Patterns

**Purpose**: Clarify when to use local task storage (`.tmp/tasks/`) vs team task tracking (`backlog.md`)

**Source**: OpenCode CLI task management system (2026-03-16)

---

## Overview

This context clarifies when to use local task storage (`.tmp/tasks/`) vs team task tracking (`backlog.md`). Each serves a different purpose in the task lifecycle.

---

## Storage Comparison

| Aspect | .tmp/tasks/ | backlog.md |
|--------|-------------|------------|
| Visibility | Local only | Team visible |
| Persistence | Temporary | Long-term |
| Git | Ignored | Tracked |
| Sync | Auto-create | On sync |

---

## Decision Tree

1. **Is the task being worked on locally?** → Use `.tmp/tasks/`
2. **Does the team need visibility?** → Run sync → appears in backlog.md
3. **Is the task complete?** → Archive to `.tmp/tasks/completed/`

---

## Usage Details

### .tmp/tasks/ (Development)

**When to use:**
- Active task files during implementation
- Subtasks created by TaskManager
- Files that may change frequently
- Tasks still in progress

**Location**: Project root `.tmp/tasks/`

**Git status**: Ignored (in .gitignore)

**Example**:
```
.tmp/tasks/
├── cli-status/
│   ├── task.json
│   └── subtasks/
│       ├── 001-implement-status.json
│       └── 002-add-validation.json
└── completed/
    └── previous-feature/
```

### backlog.md (Team Tracking)

**When to use:**
- Tasks that need team visibility
- Long-term tracking
- Cross-project coordination
- Tasks that are "ready" (not in progress)

**Location**: Project root `backlog.md`

**Git status**: Tracked

**Sync command**: `bash .opencode/skills/task-management/router.sh sync`

---

## Sync Flow

1. **Create tasks** in `.tmp/tasks/` (development)
2. **Work locally** - tasks auto-save to local storage
3. **Ready for team visibility?** → Run sync:
   ```bash
   bash .opencode/skills/task-management/router.sh sync
   ```
4. **Tasks appear in backlog.md** with `backlog_ref` field linking back to local task

---

## Commands

| Command | Purpose |
|---------|---------|
| Create task | TaskManager creates in `.tmp/tasks/` |
| Sync to backlog | `bash .opencode/skills/task-management/router.sh sync` |
| List tasks | `bash .opencode/skills/task-management/router.sh status` |
| Validate | `bash .opencode/skills/task-management/router.sh validate` |

---

## Related

- `../processes/task-planning.md` - Task planning standards
- `standards/task-schema.md` - Task definition schema
- `lookup/task-commands.md` - CLI command reference
- `guides/managing-tasks.md` - Task lifecycle management
