<!-- Context: project-intelligence/technical | Priority: critical | Version: 1.1 | Updated: 2026-03-17 -->

# Technical Domain

**Purpose**: Tech stack, architecture, and development patterns for opencode-cli.
**Last Updated**: 2026-03-17

## Quick Reference
**Update Triggers**: Tech stack changes | New patterns | Major refactoring
**Audience**: Developers, AI agents

## Primary Stack
| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| Language | TypeScript | 5.9.x | Type safety, IDE support |
| Runtime | Node.js | Latest stable | Cross-platform, npm ecosystem |
| Package Manager | pnpm | 9.x | Fast installs, workspace support |
| Testing | Jest + Cucumber | 29.x / 11.x | Unit + BDD integration tests |
| Build | tsx, ts-node | Latest | TypeScript execution |
| CLI | Custom | N/A | Debug CLI wrapper |

## Code Patterns
### Test Structure (Jest + Cucumber)
```typescript
// tests/integration/*.feature - Gherkin scenarios
// tests/integration/*.steps.ts - Step definitions
Given('condition', () => { /* setup */ });
When('action', () => { /* execute */ });
Then('assertion', () => { /* verify */ });
```

### TypeScript Config
```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true
  }
}
```

### Package Scripts (package.json)
```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "jest",
    "test:cucumber": "cucumber-js"
  }
}
```

## Development Workflow
1. `pnpm typecheck` - Type check before commit
2. `pnpm test:cucumber` - Run integration tests
3. Use `npx` for running local scripts
4. Test features via `.feature` files in `tests/integration/`

## Naming Conventions
| Type | Convention | Example |
|------|-----------|---------|
| Files | kebab-case | `config-manager.ts` |
| Components | PascalCase | `OpenCodeAgent` |
| Functions | camelCase | `loadConfig()` |
| Tests | kebab-case | `tv-episode-agent.steps.ts` |

## Code Standards
- TypeScript strict mode enabled
- No inline comments (unless complex logic)
- Use ESM (`"type": "module"`)
- Prefer async/await over promises
- Use `path.resolve()` for file paths

## 📂 Codebase References
**Implementation**: `src/config-manager.ts` - Config management
**Tests**: `tests/integration/*.feature` - BDD test scenarios
**Scripts**: `scripts/validate-repo.ts`, `scripts/demo-config-manager.ts`

## Related Files
- `business-domain.md` - Project purpose
- `decisions-log.md` - Architecture decisions
- `AGENTS.md` - Agent specifications
