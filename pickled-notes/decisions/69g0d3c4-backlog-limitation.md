---
id: 69g0d3c4-backlog-limitation
title: Backlog CLI Parent Task ID Limitation
type: decision
status: decided
created: 2026-03-16
updated: 2026-03-16
---

# Backlog CLI Parent Task ID Limitation

## Context

When using the backlog.md CLI to create tasks, discovered that each parent task ID can only hold ONE child task file. Creating multiple tasks with the same parent overwrites previous task files.

## Decision

Avoid using parent task IDs (like `-p CLI`, `-p SERVER`) when creating multiple subtasks. Instead:
- Use unique task names without parent flag, OR
- Accept that only one task per parent will be preserved, OR
- Use different parent IDs for each logical grouping

## Rationale

The backlog.md CLI stores tasks in files named `{parent-task-id}.md`. When multiple tasks share the same parent, only the last-created task file persists. This is a known limitation of the CLI.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| Use no parent | Simple, all tasks persist | No grouping | Minor inconvenience |
| Use unique parents | Keeps grouping | Many parent IDs needed | Overcomplicates |
| Submit bug report | Fix for future | No immediate fix | Time delay |

## Impact

- **Positive**: Workaround identified and documented
- **Negative**: Must remember not to reuse parent IDs when creating multiple tasks

## Related

- pickled-notes/lessons-learned/92j3g6b7-maintainer-gotchas.md
- pickles/pickle-rick.md - Methodology reference
