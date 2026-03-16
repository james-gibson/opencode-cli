#!/usr/bin/env node

/**
 * Check Context Dependencies
 * 
 * Validates consistency between:
 * 1. Actual usage - Context files referenced in agent prompts
 * 2. Declared dependencies - Dependencies in agent frontmatter
 * 3. Registry entries - Dependencies in registry.json
 * 
 * Usage:
 *   node scripts/check-context-deps.js
 *   node scripts/check-context-deps.js --fix
 *   node scripts/check-context-deps.js --verbose
 *   node scripts/check-context-deps.js <agent-name>
 */

const fs = require('fs');
const path = require('path');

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

function loadRegistry() {
  const content = fs.readFileSync(REGISTRY_PATH, 'utf-8');
  return JSON.parse(content);
}

function getAllContextFiles(dir, baseDir = dir) {
  const files = [];
  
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

function findContextReferences(agentDir, commandDir) {
  const references = new Map();
  
  // Search patterns
  const patterns = [
    { regex: /\.opencode\/context\/([^\s\)]+\.md)/g, type: 'path' },
    { regex: /@\.opencode\/context\/([^\s\)]+\.md)/g, type: '@-reference' },
    { regex: /context:([^\s\)]+)/g, type: 'dependency' }
  ];
  
  // Scan directories
  for (const dir of [agentDir, commandDir]) {
    if (!fs.existsSync(dir)) continue;
    
    const scanDir = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.name.endsWith('.md')) {
          const content = fs.readFileSync(fullPath, 'utf-8');
          
          // Strip frontmatter before searching for references
          const contentWithoutFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n/, '');
          const frontmatterLines = content.split('\n').length - contentWithoutFrontmatter.split('\n').length;
          
          const lines = contentWithoutFrontmatter.split('\n');
          const agentId = path.relative(ROOT_DIR, fullPath);
          
          lines.forEach((line, idx) => {
            for (const { regex, type } of patterns) {
              const matches = line.matchAll(regex);
              for (const match of matches) {
                const contextFile = match[1].replace(/\.md$/, '');
                
                if (!references.has(agentId)) {
                  references.set(agentId, []);
                }
                
                references.get(agentId).push({
                  file: contextFile,
                  line: frontmatterLines + idx + 1,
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

function normalizeContextPath(contextPath) {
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

function isValidContextRef(contextRef, contextDir = CONTEXT_DIR) {
  // Filter out invalid/malformed references
  if (!contextRef || contextRef.includes('`') || contextRef.includes('*') || contextRef.includes('"') || contextRef.includes("'")) {
    return false;
  }
  if (contextRef.startsWith('context:') && contextRef.includes(' ')) {
    return false;
  }
  if (contextRef === 'context:navigation' || contextRef === 'context:file') {
    return false;
  }
  // Filter example paths
  const cleanRef = contextRef.replace('context:', '');
  if (cleanRef.includes('path/to/') || cleanRef === 'legacy/old-patterns') {
    return false;
  }
  // Must start with a known category
  const validPrefixes = ['core/', 'project/', 'ui/', 'development/', 'openagents-repo/', 'project-intelligence/'];
  if (!validPrefixes.some(prefix => cleanRef.startsWith(prefix)) && !cleanRef.includes('/')) {
    return false;
  }
  // Check if file actually exists
  const possiblePaths = [
    path.join(contextDir, cleanRef + '.md'),
    path.join(contextDir, cleanRef.replace(/^(core|project|ui|development|openagents-repo|project-intelligence)\//, '$1/') + '.md')
  ];
  const fileExists = possiblePaths.some(p => fs.existsSync(p));
  return fileExists;
}

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return { frontmatter: '', content: content, yaml: {} };
  
  const yamlStr = match[1];
  const yaml = {};
  
  // Simple YAML parsing for dependencies array
  const depsMatch = yamlStr.match(/dependencies:\s*\n((?:\s+-\s+.+\n?)*)/);
  if (depsMatch) {
    yaml.dependencies = depsMatch[1]
      .split('\n')
      .filter(line => line.trim().startsWith('-'))
      .map(line => line.trim().substring(2).trim());
  }
  
  return {
    frontmatter: match[0],
    content: content,
    yaml: yaml
  };
}

function fixDependencies(agentFile, missingContexts) {
  const fullPath = path.join(ROOT_DIR, agentFile);
  if (!fs.existsSync(fullPath)) {
    console.log(`  ⚠️ File not found: ${fullPath}`);
    return false;
  }
  
  const content = fs.readFileSync(fullPath, 'utf-8');
  const { frontmatter, yaml } = parseFrontmatter(content);
  
  // Get existing dependencies
  const existingDeps = yaml.dependencies || [];
  const existingContextDeps = existingDeps.filter(d => d.startsWith('context:'));
  
  // Add missing contexts (filtering invalid ones)
  const validMissing = missingContexts.filter(ctx => isValidContextRef(ctx));
  const newDeps = [...existingContextDeps];
  
  for (const ctx of validMissing) {
    if (!newDeps.includes(ctx)) {
      newDeps.push(ctx);
    }
  }
  
  if (newDeps.length === existingContextDeps.length) {
    console.log(`  ✓ No new dependencies to add`);
    return false;
  }
  
  // Build updated frontmatter
  let newDepsStr = newDeps.map(d => `  - ${d}`).join('\n');
  
  let newFrontmatter;
  if (existingDeps.length > 0) {
    // Replace existing dependencies section
    const depsBlock = existingDeps.map(d => `  - ${d}`).join('\n');
    newFrontmatter = frontmatter.replace(
      new RegExp(`dependencies:\\s*\\n${depsBlock.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm'),
      `dependencies:\n${newDepsStr}`
    );
  } else {
    // Add dependencies section to frontmatter
    newFrontmatter = frontmatter.replace(
      /^(---\n)/m,
      `---\ndependencies:\n${newDepsStr}\n`
    );
  }
  
  const newContent = content.replace(frontmatter, newFrontmatter);
  fs.writeFileSync(fullPath, newContent, 'utf-8');
  
  console.log(`  ✓ Updated: ${newDeps.length - existingContextDeps.length} dependencies added`);
  return true;
}

function analyze() {
  console.log('\n📊 Analyzing context dependencies...\n');
  
  const registry = loadRegistry();
  const references = findContextReferences(AGENT_DIR, COMMAND_DIR);
  const allContextFiles = getAllContextFiles(CONTEXT_DIR);
  
  // Track issues
  const missingDeclarations = [];
  const unusedContexts = [];
  const missingFiles = [];
  
  // Get all registered components
  const allComps = [...registry.components.agents, ...registry.components.subagents, ...registry.components.commands];
  
  // Analyze references
  const contextUsageCount = new Map();
  
  references.forEach((refs, agentFile) => {
    // Extract agent/command ID from file path
    const agentId = path.basename(agentFile, '.md');
    
    // Get declared dependencies from both file frontmatter AND registry
    const declaredDeps = [];
    
    // First, try to read from file frontmatter
    const fullPath = path.join(ROOT_DIR, agentFile);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const { yaml } = parseFrontmatter(content);
      if (yaml.dependencies) {
        declaredDeps.push(...yaml.dependencies);
      }
    }
    
    // Also check registry as backup
    const comp = allComps.find(c => c.id.includes(agentId));
    if (comp?.dependencies) {
      for (const dep of comp.dependencies) {
        if (!declaredDeps.includes(dep)) {
          declaredDeps.push(dep);
        }
      }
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
      
      // Skip invalid references
      if (!isValidContextRef(normalizedRef)) {
        continue;
      }
      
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
    const byAgent = new Map();
    for (const decl of missingDeclarations) {
      if (!byAgent.has(decl.agent)) {
        byAgent.set(decl.agent, []);
      }
      byAgent.get(decl.agent).push(`${decl.context} (line ${decl.lines.join(', ')})`);
    }
    
    byAgent.forEach((contexts, agent) => {
      console.log(`### ${agent}`);
      console.log('Missing:');
      contexts.forEach(c => console.log(`  - ${c}`));
      console.log('');
    });
  }
  
  // FIX MODE: Update agent files with missing dependencies
  if (flags.fix && missingDeclarations.length > 0) {
    console.log('## Fixing Dependencies\n');
    
    // Group missing by agent file path
    const fixGroups = new Map();
    for (const decl of missingDeclarations) {
      const ctx = decl.context;
      if (!isValidContextRef(ctx)) continue;
      
      // Find the actual file path
      const agentPaths = [...references.keys()];
      const agentPath = agentPaths.find(p => p.endsWith(`/${decl.agent}.md`));
      if (!agentPath) continue;
      
      if (!fixGroups.has(agentPath)) {
        fixGroups.set(agentPath, new Set());
      }
      fixGroups.get(agentPath).add(ctx);
    }
    
    let fixedCount = 0;
    for (const [agentFile, contexts] of fixGroups) {
      console.log(`\n### ${path.basename(agentFile)}`);
      const contextArr = [...contexts];
      const changed = fixDependencies(agentFile, contextArr);
      if (changed) fixedCount++;
    }
    
    console.log(`\n✓ Fixed ${fixedCount} agent(s)\n`);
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
analyze();
