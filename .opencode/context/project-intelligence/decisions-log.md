<!-- Context: project-intelligence/decisions | Priority: high | Version: 1.0 | Updated: 2025-01-12 -->

# Decisions Log

> Record major architectural and business decisions with full context. This prevents "why was this done?" debates.

## Quick Reference

- **Purpose**: Document decisions so future team members understand context
- **Format**: Each decision as a separate entry
- **Status**: Decided | Pending | Under Review | Deprecated

## Decision Template

```markdown
## [Decision Title]

**Date**: YYYY-MM-DD
**Status**: [Decided/Pending/Under Review/Deprecated]
**Owner**: [Who owns this decision]

### Context
[What situation prompted this decision? What was the problem or opportunity?]

### Decision
[What was decided? Be specific about the choice made.]

### Rationale
[Why this decision? What were the alternatives and why were they rejected?]

### Alternatives Considered
| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| [Alt 1] | [Pros] | [Cons] | [Why not chosen] |
| [Alt 2] | [Pros] | [Cons] | [Why not chosen] |

### Impact
**Positive**: [What this enables or improves]
**Negative**: [What trade-offs or limitations this creates]
**Risk**: [What could go wrong]

### Related
- [Links to related decisions, PRs, issues, or documentation]
```

---

## Decision: [Title]

**Date**: YYYY-MM-DD
**Status**: [Status]
**Owner**: [Owner]

### Context
[What was happening? Why did we need to decide?]

### Decision
[What we decided]

### Rationale
[Why this was the right choice]

### Alternatives Considered
| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| [Option A] | [Good things] | [Bad things] | [Reason] |
| [Option B] | [Good things] | [Bad things] | [Reason] |

### Impact
- **Positive**: [What we gain]
- **Negative**: [What we trade off]
- **Risk**: [What to watch for]

### Related
- [Link to PR #000]
- [Link to issue #000]
- [Link to documentation]

---

## Decision: [Title]

**Date**: YYYY-MM-DD
**Status**: [Status]
**Owner**: [Owner]

### Context
[What was happening?]

### Decision
[What we decided]

### Rationale
[Why this was right]

### Alternatives Considered
| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| [Option A] | [Good things] | [Bad things] | [Reason] |

### Impact
- **Positive**: [What we gain]
- **Negative**: [What we trade off]

### Related
- [Link]

---

## Decision: Completed Phase 1 Tasks

**Date**: 2026-03-16
**Status**: Decided
**Owner**: Project Lead

### Context
Initial phase of opencode-cli development completed multiple infrastructure tasks. Need to record what was accomplished for future reference.

### Decision
Record the following completed tasks:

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

### Rationale
These tasks established the core infrastructure:
- Server setup for development/staging environments
- MCP wrapper for project tool integration
- Dynamic MCP registration system
- Robust error handling around skill loading
- Skill validation before registration

### Impact
- **Positive**: Foundation for all subsequent development
- **Negative**: Some early implementation decisions may need refactoring

### Related
- `src/cli.ts` - Main CLI implementation
- `src/config-manager.ts` - Configuration management
- `mcp-wrapper.ts` - MCP integration

---

## Decision: Backlog.md CLI Task ID Limitation

**Date**: 2026-03-16
**Status**: Decided
**Owner**: Project Lead

### Context
When using the backlog.md CLI to create tasks, discovered that each parent task ID can only hold ONE child task file. Creating multiple tasks with the same parent overwrites previous task files.

### Decision
Avoid using parent task IDs (like `-p CLI`, `-p SERVER`) when creating multiple subtasks. Instead:
- Use unique task names without parent flag, OR
- Accept that only one task per parent will be preserved, OR
- Use different parent IDs for each logical grouping

### Rationale
The backlog.md CLI has a limitation where tasks are stored in files named `{parent-task-id}.md`. When multiple tasks share the same parent, only the last-created task file persists.

### Alternatives Considered
| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| Use no parent | Simple, all tasks persist | No grouping | Minor inconvenience |
| Use unique parents | Keeps grouping | Many parent IDs needed | Overcomplicates |
| Submit bug report | Fix for future | No immediate fix | Time delay |

### Impact
- **Positive**: Workaround identified and documented
- **Negative**: Must remember not to reuse parent IDs

### Related
- This decision log entry
- AGENTS.md - Contains task management documentation

---

## Deprecated Decisions

Decisions that were later overturned (for historical context):

| Decision | Date | Replaced By | Why |
|----------|------|-------------|-----|
| [Old decision] | [Date] | [New decision] | [Reason] |

## Onboarding Checklist

- [ ] Understand the philosophy behind major architectural choices
- [ ] Know why certain technologies were chosen over alternatives
- [ ] Understand trade-offs that were made
- [ ] Know where to find decision context when questions arise
- [ ] Understand what decisions are pending and why

## Related Files

- `technical-domain.md` - Technical implementation affected by these decisions
- `business-tech-bridge.md` - How decisions connect business and technical
- `living-notes.md` - Current open questions that may become decisions
