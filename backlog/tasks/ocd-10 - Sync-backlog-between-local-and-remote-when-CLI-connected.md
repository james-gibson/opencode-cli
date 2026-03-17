---
id: OCD-10
title: Sync backlog between local and remote when CLI connected
status: To Do
assignee: []
created_date: '2026-03-17 05:29'
labels:
  - feature
  - backlog
  - sync
  - remote
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
When CLI is connected to a remote prototype server and modifies backlog (create/edit), sync the changes to both local and remote backlogs.

## Problem
- CLI connected to remote server creates a backlog task
- Task only saved locally, not on remote
- Remote user doesn't see the task

## Solution
1. Detect if CLI is connected to remote (session ID + server URL available)
2. When creating backlog task:
   - Save locally as usual
   - POST to remote /backlog endpoint if connected
3. When editing/deleting:
   - Apply locally
   - Sync to remote
4. Optionally: Pull remote tasks on connect

## API Endpoints Needed
- POST /backlog - Create task on remote
- PUT /backlog/:id - Update task
- DELETE /backlog/:id - Delete task
- GET /backlog - Fetch remote tasks

## Implementation
- Add sync logic to cli.sh or config-manager
- Add remote endpoints to prototype-server.ts
- Handle offline scenario gracefully

## Backlog Structure Auto-Creation
The backlog CLI expects a certain folder structure:
- `.backlog/` directory
- `backlog.json` config  
- `tasks/`, `docs/`, `decisions/` subdirectories

Before syncing, ensure structure exists:
1. Check if `.backlog/` exists
2. If not, run `backlog init` automatically
3. Then proceed with sync

This can be a standalone "backlog-ensure" skill that wraps backlog commands:
```bash
# Instead of: npx backlog task create ...
# Use: bash .opencode/skills/backlog/ensure.sh task create ...
```

The ensure script:
1. Checks if .backlog/ exists
2. If not, runs backlog init with defaults
3. Then runs the actual backlog command

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Tasks sync bidirectionally when connected
<!-- SECTION:DESCRIPTION:END -->
<!-- AC:END -->
