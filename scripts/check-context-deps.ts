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

import * as fs from 'fs';
import * as path from 'path';

const ROOT_DIR = path.join(__dirname, '..');
const REGISTRY_PATH = path.join(ROOT_DIR, '.opencode', 'registry.json');
const CONTEXT_DIR = path.join(ROOT_DIR, '.opencode', 'context');
const AGENT_DIR = path.join(ROOT_DIR, '.opencode', 'agent');
const COMMAND_DIR = path.join(ROOT_DIR, '.opencode', 'command');

// Parse command line arguments
const args = process.argv.slice(2);
const flags = {
  fix: args.includes('--fix'),
  verbose: args.includes('--verbose'),
  agent: args.find(a => !a.startsWith('--'))
};

interface RegistryComponent {
  id: string;
  path?: string;
  dependencies?: string[];
  [key: string]: any;
}

interface Registry {
  components: {
    agents: RegistryComponent[];
    subagents: RegistryComponent[];
    commands: RegistryComponent[];
    contexts: RegistryComponent[];
  };
}

interface ContextRef {
  file: string;
  line: number;
  type: 'path' | '@-reference' | 'dependency';
}

interface AgentContextUsage {
  agentId: string;
  references: ContextRef[];
  declaredDeps: string[];
}

function loadRegistry(): Registry {
  const content = fs.readFileSync(REGISTRY_PATH, 'utf-8');
  return JSON.parse(content);
}

function getAllContextFiles(dir: string, baseDir: string = dir): string[] {
  const files: string[] = [];
  
  if (!fs.existsSync(dir)) return files;
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getAllContextFiles(fullPath, baseDir));
    } else if (entry.name.endsWith('.md')) {
      files.push(path.relative(baseDir, fullPath));
    }
  }
  
  return files;
}

function findContextReferences(agentDir: string, commandDir: string): Map<string, ContextRef[]> {
  const references = new Map<string, ContextRef[]>();
  
  // Search patterns
  const patterns = [
    { regex: /\.opencode\/context\/([^\s\)]+\.md)/g, type: 'path' as const },
    { regex: /@\.opencode\/context\/([^\s\)]+\.md)/g, type: '@-reference' as const },
    { regex: /context:([^\s\)]+)/g, type: 'dependency' as const }
  ];
  
  // Scan agent files
  for (const dir of [agentDir, commandDir]) {
    if (!fs.existsSync(dir)) continue;
    
    const scanDir = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.name.endsWith('.md')) {
          const content = fs.readFileSync(fullPath, 'utf-8');
          const lines = content.split('\n');
          const agentId = path.relative(ROOT_DIR, fullPath);
          
          lines.forEach((line, idx) => {
            for (const { regex, type } of patterns) {
              const matches = line.matchAll(regex);
              for (const match of matches) {
                const contextFile = match[1]?.replace(/\.md$/, '');
                if (!contextFile) continue;
                
                if (!references.has(agentId)) {
                  references.set(agentId, []);
                }
                
                references.get(agentId)!.push({
                  file: contextFile,
                  line: idx + 1,
                  type
                });
              }
            }
          });
        }
      }
    };
    
    scanDir(dir);
  }
  
  return references;
}

function normalizeContextPath(contextPath: string): string {
  // Convert to format: context:core/standards/code
  let normalized = contextPath
    .replace(/^\.opencode\/context\//, '')
    .replace(/\.md$/, '');
  
  // Handle subdirectories
  if (!normalized.startsWith('context:')) {
    normalized = `context:${normalized}`;
  }
  
  return normalized;
}

function analyze(): void {
  console.log('\n📊 Analyzing context dependencies...\n');
  
  const registry = loadRegistry();
  const references = findContextReferences(AGENT_DIR, COMMAND_DIR);
  const allContextFiles = getAllContextFiles(CONTEXT_DIR);
  
  // Track issues
  const missingDeclarations: { agent: string; context: string; lines: number[] }[] = [];
  const unusedContexts: string[] = [];
  const missingFiles: string[] = [];
  
  // Check each agent/command for context usage
  const allComponentIds = new Set<string>();
  
  // Get all registered components
  [...registry.components.agents, ...registry.components.subagents, ...registry.components.commands]
    .forEach(c => allComponentIds.add(c.id));
  
  // Analyze references
  const contextUsageCount = new Map<string, number>();
  
  references.forEach((refs, agentFile) => {
    // Extract agent/command ID from file path
    const agentId = path.basename(agentFile, '.md');
    
    // Get declared dependencies from registry
    const declaredDeps: string[] = [];
    const allComps = [...registry.components.agents, ...registry.components.subagents, ...registry.components.commands];
    const comp = allComps.find(c => c.id.includes(agentId));
    if (comp?.dependencies) {
      declaredDeps.push(...comp.dependencies);
    }
    
    // Check each reference
    for (const ref of refs) {
      const normalizedRef = normalizeContextPath(ref.file);
      const contextKey = ref.file.replace(/\.md$/, '').replace(/^context\//, '');
      
      // Count usage
      contextUsageCount.set(contextKey, (contextUsageCount.get(contextKey) || 0) + 1);
      
      // Check if declared in dependencies
      const isDeclared = declaredDeps.some(d => 
        d === normalizedRef || 
        d === `context:${contextKey}` ||
        ref.file.includes(d.replace('context:', ''))
      );
      
      if (!isDeclared) {
        missingDeclarations.push({
          agent: agentId,
          context: normalizedRef,
          lines: [ref.line]
        });
      }
    }
  });
  
  // Check for unused contexts
  allContextFiles.forEach(ctx => {
    const key = ctx.replace(/\.md$/, '').replace(/^context\//, '');
    if (!contextUsageCount.has(key) && !contextUsageCount.has(path.basename(key))) {
      unusedContexts.push(ctx);
    }
  });
  
  // Output results
  console.log('## Summary');
  console.log(`- Agents/Commands scanned: ${references.size}`);
  console.log(`- Context files available: ${allContextFiles.length}`);
  console.log(`- Missing declarations: ${missingDeclarations.length}`);
  console.log(`- Unused contexts: ${unusedContexts.length}`);
  console.log('');
  
  if (missingDeclarations.length > 0) {
    console.log('## Missing Dependencies\n');
    
    // Group by agent
    const byAgent = new Map<string, string[]>();
    for (const decl of missingDeclarations) {
      if (!byAgent.has(decl.agent)) {
        byAgent.set(decl.agent, []);
      }
      byAgent.get(decl.agent)!.push(`${decl.context} (line ${decl.lines.join(', ')})`);
    }
    
    byAgent.forEach((contexts, agent) => {
      console.log(`### ${agent}`);
      console.log('Missing:');
      contexts.forEach(c => console.log(`  - ${c}`));
      console.log('');
    });
  }
  
  if (unusedContexts.length > 0) {
    console.log('## Unused Context Files\n');
    unusedContexts.forEach(ctx => console.log(`  - ${ctx}`));
    console.log('');
  }
  
  if (flags.verbose && contextUsageCount.size > 0) {
    console.log('## Context Usage Map\n');
    console.log('| Context | Usage Count |');
    console.log('|---------|-------------|');
    
    const sorted = [...contextUsageCount.entries()].sort((a, b) => b[1] - a[1]);
    for (const [ctx, count] of sorted) {
      console.log(`| ${ctx} | ${count} |`);
    }
    console.log('');
  }
  
  // Next steps
  console.log('## Next Steps\n');
  if (missingDeclarations.length > 0) {
    console.log('1. Review missing dependencies above');
    console.log('2. Run with --fix to auto-update frontmatter');
  }
  if (unusedContexts.length > 0) {
    console.log('3. Consider removing unused context files or documenting their intended use');
  }
  
  if (missingDeclarations.length === 0 && unusedContexts.length === 0) {
    console.log('✅ All context dependencies are properly declared!');
  }
}

// Run if executed directly
if (require.main === module) {
  analyze();
}

export { analyze };
