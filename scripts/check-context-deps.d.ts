#!/usr/bin/env npx ts-node
/**
 * Check Context Dependencies
 *
 * Validates consistency between:
 * 1. Actual usage - Context files referenced in agent prompts
 * 2. Declared dependencies - Dependencies in agent frontmatter
 * 3. Registry entries - Dependencies in registry.json
 *
 * Usage:
 *   npx ts-node scripts/check-context-deps.ts
 *   npx ts-node scripts/check-context-deps.ts --fix
 *   npx ts-node scripts/check-context-deps.ts --verbose
 *   npx ts-node scripts/check-context-deps.ts <agent-name>
 */
declare function analyze(): void;
export { analyze };
//# sourceMappingURL=check-context-deps.d.ts.map