---
id: 92j3g6b7-maintainer-gotchas
title: Maintainer Gotchas
type: lesson
status: active
created: 2026-03-16
updated: 2026-03-16
---

# Maintainer Gotchas

## Context

Things to watch out for when working on this project.

## Gotchas

### 1. Backlog CLI Parent Task IDs

**Warning**: Do NOT use `-p PARENT` flag when creating multiple tasks with the same parent - only the last task persists.

```bash
# BAD - only last task survives
npx backlog task create "Task 1" -p CLI
npx backlog task create "Task 2" -p CLI  # Overwrites Task 1!

# GOOD - all tasks persist
npx backlog task create "Task 1" -l cli
npx backlog task create "Task 2" -l cli
```

**Related**: pickled-notes/decisions/69g0d3c4-backlog-limitation.md

### 2. Context Dependency Validation Edge Cases

**Warning**: The check-context-deps.cjs script filters invalid references but may miss some edge cases.

**What to watch**:
- Example paths in documentation (e.g., `context:path/to/file`)
- Malformed references with trailing backticks
- Non-existent context files referenced

**Recommendation**: Always manually verify dependencies after running --fix

### 3. Skills Loading Failures

**Warning**: Skills are loaded with try-catch but failures are logged as warnings, not errors.

**What to watch**:
- Skill failures don't crash CLI but are logged
- Check logs when debugging skill-related issues
- Verify skill frontmatter is valid

### 4. TypeScript Compilation

**Warning**: Always run `npm run typecheck` before commits.

**What to watch**:
- Type errors will fail the build
- Implicit any types are not allowed
- Strict null checks are enabled

## Summary

| Gotcha | Impact | Mitigation |
|--------|--------|------------|
| Backlog parent IDs | Lost tasks | Don't reuse parent flags |
| Context deps edge cases | Missing declarations | Manual verification |
| Skill loading failures | Silent failures | Check logs |
| TypeScript errors | Build failure | Run typecheck |

## Related

- pickled-notes/decisions/69g0d3c4-backlog-limitation.md
- pickled-notes/lessons-learned/81i2f5a6-what-works-well.md
- pickles/pickle-rick.md - Methodology reference
