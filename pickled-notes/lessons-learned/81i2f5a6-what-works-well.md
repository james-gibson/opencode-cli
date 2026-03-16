---
id: 81i2f5a6-what-works-well
title: What Works Well - Lessons Learned
type: lesson
status: active
created: 2026-03-16
updated: 2026-03-16
---

# What Works Well - Lessons Learned

## Context

After completing Phase 1 development, certain approaches proved particularly effective.

## Lessons

### 1. TypeScript Strict Mode

**What**: Using TypeScript with strict type checking
**Why it works**: Catches errors at compile time, prevents runtime type errors
**Where**: tsconfig.json, all .ts files

### 2. Skill Discovery with Try-Catch

**What**: Wrapping skill discovery in try-catch in cli.ts
**Why it works**: Graceful degradation when skills fail to load
**Where**: src/cli.ts - discoverSkills() call

```typescript
try {
  skills = discoverSkills(ROOT_DIR);
  toolDefs = skillsAsToolDefinitions(skills);
} catch (e) {
  console.error("[CLI] Failed to load skills:", e instanceof Error ? e.message : String(e));
}
```

### 3. Context Dependency Validation

**What**: Automated checking of agent dependencies with check-context-deps.cjs
**Why it works**: Prevents missing dependencies, ensures agents have required context
**Where**: scripts/check-context-deps.cjs

### 4. Registry-Based Component Tracking

**What**: Centralized component definitions in registry.json
**Why it works**: Single source of truth for agents, commands, skills
**Where**: .opencode/registry.json

## Recommendations

- Continue using TypeScript strict mode for all new code
- Always wrap external module loading in try-catch
- Run validation scripts before commits
- Keep registry.json in sync with actual components

## Related

- pickled-notes/decisions/47e8a1b2-phase1-completion.md
- pickles/pickle-rick.md - Methodology reference
