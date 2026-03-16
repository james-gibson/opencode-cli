#!/usr/bin/env node

const { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, statSync } = require('fs');
const { join, dirname, basename } = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = process.cwd();
const REGISTRY_PATH = join(PROJECT_ROOT, '.opencode', 'registry.json');
const AGENT_DIR = join(PROJECT_ROOT, '.opencode', 'agent');
const SKILL_DIR = join(PROJECT_ROOT, '.opencode', 'skills');
const COMPOSED_DIR = join(PROJECT_ROOT, '.tmp', 'composed-agents');

interface Registry {
  version: string;
  categories: string[];
  components: {
    agents: Component[];
    subagents: Component[];
    commands: Component[];
    skills: Component[];
    contexts: Component[];
    tools: Component[];
    plugins: Component[];
  };
}

interface Component {
  id: string;
  name: string;
  type: string;
  path?: string;
  description: string;
  personality?: Record<string, string>;
  skills?: string[];
  tags?: string[];
  dependencies?: string[];
  category?: string;
}

interface Frontmatter {
  dependencies?: string[];
  name: string;
  description: string;
  mode?: string;
  temperature?: number;
  permission?: Record<string, Record<string, string>>;
}

function loadRegistry(): Registry {
  if (!existsSync(REGISTRY_PATH)) {
    console.log('❌ Registry not found. Run from project with .opencode/registry.json');
    process.exit(1);
  }
  return JSON.parse(readFileSync(REGISTRY_PATH, 'utf-8'));
}

function saveRegistry(registry: Registry): void {
  writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
}

function parseFrontmatter(content: string): { frontmatter: Frontmatter; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { frontmatter: { name: '', description: '' }, body: content };
  }
  const fm = match[1] ?? '';
  const body = match[2] ?? '';
  
  const result: Frontmatter = { name: '', description: '' };
  for (const line of fm.split('\n')) {
    const [key, ...valueParts] = line.split(':');
    const value = valueParts.join(':').trim();
    if (key && value) {
      if (key === 'name') result.name = value.replace(/^["']|["']$/g, '');
      else if (key === 'description') result.description = value.replace(/^["']|["']$/g, '');
      else if (key === 'mode') result.mode = value;
      else if (key === 'temperature') result.temperature = parseFloat(value);
      else if (key === 'dependencies') {
        result.dependencies = value.replace(/^\[|\]$/g, '').split(',').map((s: string) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      }
    }
  }
  return { frontmatter: result, body: body };
}

function findAgentPath(name: string): string | null {
  const searchDirs = [
    join(AGENT_DIR, 'core'),
    join(AGENT_DIR, 'subagents', 'core'),
    join(AGENT_DIR, 'subagents', 'code'),
    join(AGENT_DIR, 'subagents', 'development'),
    join(AGENT_DIR, 'subagents', 'system-builder'),
    join(AGENT_DIR, 'subagents'),
    join(AGENT_DIR, 'composed'),
  ];
  
  const nameLower = name.toLowerCase();
  
  for (const dir of searchDirs) {
    if (!existsSync(dir)) continue;
    if (!statSync(dir).isDirectory()) continue;
    const items = readdirSync(dir);
    for (const item of items) {
      const fullPath = join(dir, item);
      const stat = statSync(fullPath);
      if (!stat.isFile() || !item.endsWith('.md')) continue;
      
      const content = readFileSync(fullPath, 'utf-8');
      const { frontmatter } = parseFrontmatter(content);
      
      if (frontmatter.name && frontmatter.name.toLowerCase() === nameLower) {
        return fullPath;
      }
      
      const baseName = item.replace('.md', '').toLowerCase();
      if (baseName.includes(nameLower) || nameLower.includes(baseName)) {
        return fullPath;
      }
    }
  }
  return null;
}

function findSkillPath(name: string): string | null {
  const skillRoot = join(SKILL_DIR, name);
  if (existsSync(skillRoot)) {
    return skillRoot;
  }
  return null;
}

function getAgentCategory(path: string): string {
  const parts = path.split('/agent/');
  if (parts.length < 2) return 'core';
  const afterParts = (parts[1] ?? '').split('/');
  const after = afterParts[0] ?? 'core';
  return after;
}

function generateAgentId(name: string): string {
  return `agent:${name.toLowerCase().replace(/\s+/g, '-')}`;
}

function generateSkillId(name: string): string {
  return `skill:${name.toLowerCase().replace(/\s+/g, '-')}`;
}

function listAgents(): void {
  const registry = loadRegistry();
  console.log('\n📋 Agents:\n');
  for (const agent of registry.components.agents) {
    console.log(`  ${agent.name} (${agent.id})`);
    console.log(`    Category: ${agent.category}`);
    console.log(`    Description: ${agent.description.substring(0, 60)}...`);
    console.log('');
  }
  
  console.log('\n📋 Subagents:\n');
  for (const subagent of registry.components.subagents || []) {
    console.log(`  ${subagent.name} (${subagent.id})`);
    console.log(`    Category: ${subagent.category}`);
    console.log('');
  }
}

function listSkills(): void {
  const registry = loadRegistry();
  console.log('\n🛠️  Skills:\n');
  for (const skill of registry.components.skills) {
    console.log(`  ${skill.name} (${skill.id})`);
    console.log(`    Category: ${skill.category}`);
    console.log(`    Description: ${skill.description.substring(0, 60)}...`);
    console.log('');
  }
}

function showAgent(name: string): void {
  const path = findAgentPath(name);
  if (!path) {
    console.log(`❌ Agent "${name}" not found`);
    return;
  }
  const content = readFileSync(path, 'utf-8');
  console.log(`\n📄 Agent: ${name}`);
  console.log(`   Path: ${path}\n`);
  console.log(content);
}

function showSkill(name: string): void {
  const path = findSkillPath(name);
  if (!path) {
    console.log(`❌ Skill "${name}" not found`);
    return;
  }
  
  const skillMdPath = join(path, 'SKILL.md');
  if (existsSync(skillMdPath)) {
    const content = readFileSync(skillMdPath, 'utf-8');
    console.log(`\n📄 Skill: ${name}`);
    console.log(`   Path: ${path}\n`);
    console.log(content);
  } else {
    console.log(`❌ SKILL.md not found in ${path}`);
  }
}

function addAgent(name: string, category: string = 'development', template: string = 'agent'): void {
  const templatePath = join(dirname(__filename), '..', 'templates', `${template}.yaml`);
  
  if (!existsSync(templatePath)) {
    console.log(`❌ Template "${template}" not found`);
    return;
  }
  
  const templateContent = readFileSync(templatePath, 'utf-8');
  const agentContent = templateContent
    .replace(/AGENT_NAME/g, name)
    .replace(/DESCRIPTION/g, `Description for ${name}`)
    .replace(/SYSTEM_CONTEXT/g, `System context for ${name}`)
    .replace(/DOMAIN_CONTEXT/g, 'Domain context');
  
  const agentDir = join(AGENT_DIR, 'subagents', category);
  if (!existsSync(agentDir)) {
    mkdirSync(agentDir, { recursive: true });
  }
  
  const fileName = `${name.toLowerCase().replace(/\s+/g, '-')}.md`;
  const filePath = join(agentDir, fileName);
  
  if (existsSync(filePath)) {
    console.log(`❌ Agent already exists at ${filePath}`);
    return;
  }
  
  writeFileSync(filePath, agentContent);
  console.log(`✓ Created agent: ${filePath}`);
  
  const registry = loadRegistry();
  const newAgent: Component = {
    id: generateAgentId(name),
    name,
    type: 'agent',
    path: `.opencode/agent/subagents/${category}/${fileName}`,
    description: `Description for ${name}`,
    tags: [category],
    category,
    dependencies: [],
  };
  
  registry.components.agents.push(newAgent);
  saveRegistry(registry);
  console.log(`✓ Registered agent in registry.json`);
}

function addSkill(name: string): void {
  const skillDir = join(SKILL_DIR, name);
  
  if (existsSync(skillDir)) {
    console.log(`❌ Skill "${name}" already exists at ${skillDir}`);
    return;
  }
  
  mkdirSync(skillDir, { recursive: true });
  mkdirSync(join(skillDir, 'scripts'), { recursive: true });
  
  const skillMd = `# ${name}\n\n> **Purpose**: Description for ${name}\n\n---\n\n## Commands\n\nAdd commands here.\n`;
  writeFileSync(join(skillDir, 'SKILL.md'), skillMd);
  
  const routerSh = `#!/usr/bin/env bash
# ${name} skill router
echo "Skill ${name} - implement commands"
`;
  writeFileSync(join(skillDir, 'router.sh'), routerSh);
  
  console.log(`✓ Created skill: ${skillDir}`);
  
  const registry = loadRegistry();
  const newSkill: Component = {
    id: generateSkillId(name),
    name,
    type: 'skill',
    path: `.opencode/skills/${name}/`,
    description: `Description for ${name}`,
    category: 'development',
    dependencies: [],
  };
  
  registry.components.skills.push(newSkill);
  saveRegistry(registry);
  console.log(`✓ Registered skill in registry.json`);
}

function removeAgent(name: string): void {
  const path = findAgentPath(name);
  if (!path) {
    console.log(`❌ Agent "${name}" not found`);
    return;
  }
  
  const registry = loadRegistry();
  const agentId = generateAgentId(name);
  
  const index = registry.components.agents.findIndex(a => a.id === agentId);
  if (index >= 0) {
    registry.components.agents.splice(index, 1);
    saveRegistry(registry);
    console.log(`✓ Removed from registry.json`);
  }
  
  rmSync(path);
  console.log(`✓ Removed agent file: ${path}`);
}

function removeSkill(name: string): void {
  const path = findSkillPath(name);
  if (!path) {
    console.log(`❌ Skill "${name}" not found`);
    return;
  }
  
  const registry = loadRegistry();
  const skillId = generateSkillId(name);
  
  const index = registry.components.skills.findIndex(s => s.id === skillId);
  if (index >= 0) {
    registry.components.skills.splice(index, 1);
    saveRegistry(registry);
    console.log(`✓ Removed from registry.json`);
  }
  
  rmSync(path, { recursive: true });
  console.log(`✓ Removed skill directory: ${path}`);
}

function editAgent(name: string): void {
  const path = findAgentPath(name);
  if (!path) {
    console.log(`❌ Agent "${name}" not found`);
    return;
  }
  
  const editor = process.env.EDITOR || 'vim';
  execSync(`${editor} "${path}"`, { stdio: 'inherit' });
  
  console.log(`✓ Edited agent: ${path}`);
}

function composeAgents(baseAgent: string, withAgents: string[], options: { save?: boolean; path?: string } = {}): void {
  const basePath = findAgentPath(baseAgent);
  if (!basePath) {
    console.log(`❌ Base agent "${baseAgent}" not found`);
    return;
  }
  
  const baseContent = readFileSync(basePath, 'utf-8');
  const { frontmatter: baseFm, body: baseBody } = parseFrontmatter(baseContent);
  
  const allContent = [baseContent];
  const allDeps = [...(baseFm.dependencies || [])];
  
  for (const agentName of withAgents) {
    const agentPath = findAgentPath(agentName);
    if (!agentPath) {
      console.log(`⚠️  Agent "${agentName}" not found, skipping`);
      continue;
    }
    const content = readFileSync(agentPath, 'utf-8');
    allContent.push(content);
    
    const { frontmatter } = parseFrontmatter(content);
    if (frontmatter.dependencies) {
      allDeps.push(...frontmatter.dependencies);
    }
  }
  
  const composedDeps = [...new Set(allDeps)];
  
  const composedName = `${baseFm.name} + ${withAgents.join(' + ')}`;
  const composedId = `${baseAgent}-with-${withAgents.join('-')}`;
  
  let outputDir: string;
  let outputPath: string;
  
  if (options.save) {
    outputDir = join(AGENT_DIR, 'composed');
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }
    outputPath = join(outputDir, `${composedId}.md`);
  } else if (options.path) {
    outputDir = options.path;
    outputPath = join(outputDir, `${composedId}.md`);
  } else {
    outputDir = COMPOSED_DIR;
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }
    outputPath = join(outputDir, `${composedId}.md`);
  }
  
  const composedContent = `---
name: ${composedName}
description: "Composed agent: ${baseFm.name} with ${withAgents.join(', ')}"
mode: composed
dependencies:
${composedDeps.map(d => `  - ${d}`).join('\n')}
---

# ${composedName}

> **Composed from**: ${baseFm.name} + ${withAgents.join(', ')}

---

## Combined Rules

${allContent.map((c, i) => `### From ${i === 0 ? baseAgent : withAgents[i - 1]}\n\n${c}`).join('\n\n---\n\n')}

---

*Generated by registry compose command*
`;
  
  writeFileSync(outputPath, composedContent);
  console.log(`✓ Composed agent saved to: ${outputPath}`);
  
  if (options.save) {
    const registry = loadRegistry();
    const newAgent: Component = {
      id: `agent:composed-${composedId}`,
      name: composedName,
      type: 'agent',
      path: outputPath.replace(PROJECT_ROOT + '/', ''),
      description: `Composed agent: ${baseFm.name} with ${withAgents.join(', ')}`,
      tags: ['composed'],
      category: 'composed',
      dependencies: withAgents.map(a => generateAgentId(a)),
    };
    registry.components.agents.push(newAgent);
    saveRegistry(registry);
    console.log(`✓ Registered composed agent in registry.json`);
  }
}

function listComposed(): void {
  const dirs = [join(AGENT_DIR, 'composed'), COMPOSED_DIR];
  
  console.log('\n📦 Composed Agents:\n');
  
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir).filter((f: string) => f.endsWith('.md'));
    for (const file of files) {
      const content = readFileSync(join(dir, file), 'utf-8');
      const { frontmatter } = parseFrontmatter(content);
      console.log(`  ${frontmatter.name ?? 'Unnamed'}`);
      console.log(`    Path: ${join(dir, file)}`);
      console.log('');
    }
  }
}

function validateRegistry(): void {
  const registry = loadRegistry();
  console.log('\n🔍 Validating registry...\n');
  
  let errors = 0;
  let warnings = 0;
  
  for (const agent of registry.components.agents) {
    if (agent.path && !existsSync(join(PROJECT_ROOT, agent.path))) {
      console.log(`❌ Agent "${agent.name}" has missing path: ${agent.path}`);
      errors++;
    }
  }
  
  for (const skill of registry.components.skills) {
    if (skill.path && !existsSync(join(PROJECT_ROOT, skill.path))) {
      console.log(`❌ Skill "${skill.name}" has missing path: ${skill.path}`);
      errors++;
    }
  }
  
  if (errors === 0) {
    console.log('✅ Registry validation passed');
  } else {
    console.log(`\n❌ ${errors} error(s) found`);
  }
}

function syncRegistry(): void {
  const registry = loadRegistry();
  console.log('\n🔄 Syncing registry with file system...\n');
  
  const agentFiles: string[] = [];
  const findAgents = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const item of readdirSync(dir)) {
      const fullPath = join(dir, item);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        findAgents(fullPath);
      } else if (item.endsWith('.md')) {
        agentFiles.push(fullPath);
      }
    }
  };
  findAgents(AGENT_DIR);
  
  console.log(`Found ${agentFiles.length} agent files`);
  
  const registryIds = new Set(registry.components.agents.map(a => a.id));
  
  for (const file of agentFiles) {
    const content = readFileSync(file, 'utf-8');
    const { frontmatter } = parseFrontmatter(content);
    if (!frontmatter.name) continue;
    
    const id = generateAgentId(frontmatter.name);
    const relativePath = file.replace(PROJECT_ROOT + '/', '');
    
    if (!registryIds.has(id)) {
      console.log(`➕ Adding: ${frontmatter.name}`);
      registry.components.agents.push({
        id,
        name: frontmatter.name,
        type: 'agent',
        path: relativePath,
        description: frontmatter.description,
        category: getAgentCategory(file),
        dependencies: frontmatter.dependencies || [],
      });
    }
  }
  
  saveRegistry(registry);
  console.log('\n✅ Registry synced');
}

const command = process.argv[2];
const args = process.argv.slice(3);

switch (command) {
  case 'agent':
    const agentCmd = args[0];
    switch (agentCmd) {
      case 'list':
        listAgents();
        break;
      case 'show':
        if (args[1]) showAgent(args[1]);
        else console.log('Usage: registry agent show <name>');
        break;
      case 'add':
        if (args[1]) addAgent(args[1], args[3], args[5]);
        else console.log('Usage: registry agent add <name> [--category <cat>] [--template <template>]');
        break;
      case 'remove':
      case 'rm':
        if (args[1]) removeAgent(args[1]);
        else console.log('Usage: registry agent remove <name>');
        break;
      case 'edit':
        if (args[1]) editAgent(args[1]);
        else console.log('Usage: registry agent edit <name>');
        break;
      default:
        console.log('Commands: list, show, add, remove, edit');
    }
    break;
    
  case 'skill':
    const skillCmd = args[0];
    switch (skillCmd) {
      case 'list':
        listSkills();
        break;
      case 'show':
        if (args[1]) showSkill(args[1]);
        else console.log('Usage: registry skill show <name>');
        break;
      case 'add':
        if (args[1]) addSkill(args[1]);
        else console.log('Usage: registry skill add <name>');
        break;
      case 'remove':
      case 'rm':
        if (args[1]) removeSkill(args[1]);
        else console.log('Usage: registry skill remove <name>');
        break;
      default:
        console.log('Commands: list, show, add, remove');
    }
    break;
    
  case 'compose':
    if (args[0]) {
      const withIndex = args.indexOf('--with');
      const saveIndex = args.indexOf('--save');
      const pathIndex = args.indexOf('--path');
      
      const baseAgent = args[0] ?? '';
      const withAgents: string[] = [];
      
      if (withIndex >= 0) {
        for (let i = withIndex + 1; i < args.length; i++) {
          const arg = args[i];
          if (!arg || arg.startsWith('--')) break;
          withAgents.push(arg);
        }
      }
      
      const composeOptions: { save?: boolean; path?: string } = {
        save: saveIndex >= 0,
      };
      const pathValue = args[pathIndex + 1];
      if (pathIndex >= 0 && pathValue && typeof pathValue === 'string') {
        composeOptions.path = pathValue;
      }
      
      composeAgents(baseAgent, withAgents, composeOptions);
    } else {
      listComposed();
    }
    break;
    
  case 'sync':
    syncRegistry();
    break;
    
  case 'validate':
    validateRegistry();
    break;
    
  case 'help':
  default:
    console.log(`
📦 Registry Management
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Usage: registry <command> [options]

AGENTS:
  agent list                       List all agents
  agent show <name>                Show agent definition
  agent add <name> [--category <cat>] [--template <template>]
  agent edit <name>                Edit in \$EDITOR
  agent remove <name>              Remove agent

SKILLS:
  skill list                       List all skills
  skill show <name>                Show skill definition  
  skill add <name>                 Add new skill
  skill remove <name>              Remove skill

COMPOSITION:
  compose <agent> --with <agent1> --with <agent2>  Compose agents
  compose <agent> --with <x> --save                 Compose and persist to disk
  compose <agent> --with <x> --path <dir>           Compose to custom path
  compose                          List composed agents

REGISTRY:
  sync                            Sync registry.json with file system
  validate                        Validate registry integrity

EXAMPLES:
  registry agent list
  registry agent add MyAgent --category development --template agent
  registry compose coder --with tester --with reviewer
  registry compose coder --with tester --save
  registry sync
`);
}
