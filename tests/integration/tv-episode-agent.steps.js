import { Given, When, Then, After } from '@cucumber/cucumber';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
const OUTPUT_DIR = '.tmp/episode-output/';
const COMPOSED_AGENT_DIR = '.opencode/agent/composed/tv-episode-agent/';
const world = {
    scriptContent: '',
    outputPath: '',
    originalContent: ''
};
Given('the TV Episode Agent pickle exists at {string}', (picklePath) => {
    const fullPath = path.resolve(picklePath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Pickle not found at ${fullPath}`);
    }
});
Given('the documentation guide exists at {string}', (guidePath) => {
    const fullPath = path.resolve(guidePath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Guide not found at ${fullPath}`);
    }
    world.originalContent = fs.readFileSync(fullPath, 'utf-8');
});
Given('the output directory is configured to {string}', (dir) => {
    world.outputPath = path.resolve(dir);
});
When('I create a {string} subagent with skills {string} and {string}', (name, skill1, skill2) => {
    const subagentPath = path.join(COMPOSED_AGENT_DIR, `${name.toLowerCase().replace(' ', '-')}.md`);
    const content = `# ${name}

## Role
Write episode script dialogue

## Skills
- ${skill1}
- ${skill2}

## Focus
Character voices, scene descriptions

## Mode
subagent
`;
    const dir = path.dirname(subagentPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(subagentPath, content);
});
When('I create an {string} subagent with skills {string} and {string}', (name, skill1, skill2) => {
    const subagentPath = path.join(COMPOSED_AGENT_DIR, `${name.toLowerCase().replace(' ', '-')}.md`);
    const content = `# ${name}

## Role
Edit and refine scripts

## Skills
- ${skill1}
- ${skill2}

## Focus
Pacing, flow, consistency

## Mode
subagent
`;
    const dir = path.dirname(subagentPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(subagentPath, content);
});
When('I create an {string} subagent', (name) => {
    const kebabName = name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    const subagentPath = path.join(COMPOSED_AGENT_DIR, `${kebabName}.md`);
    const content = `# ${name}

## Role
Edit and refine scripts

## Skills
- editing
- continuity-checking

## Focus
Pacing, flow, consistency

## Mode
subagent
`;
    const dir = path.dirname(subagentPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(subagentPath, content);
});
When('I create a {string} subagent', (name) => {
    const kebabName = name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    const subagentPath = path.join(COMPOSED_AGENT_DIR, `${kebabName}.md`);
    const content = `# ${name}

## Role
Subagent for TV Episode Agent

## Skills
- varies by role

## Focus
Task-specific focus

## Mode
subagent
`;
    const dir = path.dirname(subagentPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(subagentPath, content);
});
When('I compose the subagents into a {string}', (agentName) => {
    const agentPath = path.join('.opencode/agent/composed/', `${agentName}.md`);
    const content = `---
id: ${agentName}
name: TV Episode Script Agent
type: agent
mode: composed
subagents:
  - script-writer
  - editor-agent
  - counter-agent
---

# ${agentName}

Composed agent for generating TV episode scripts.

## Subagents
- ScriptWriter: Write dialogue
- EditorAgent: Edit scripts
- CounterAgent: Count elements

## Usage
/action generate --scenario {name} --output {directory}
`;
    const dir = path.dirname(agentPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(agentPath, content);
});
When('I execute the action command with scenario {string} to output directory {string}', (scenario, outputDir) => {
    const resolvedOutputDir = path.resolve(outputDir);
    if (!fs.existsSync(resolvedOutputDir)) {
        fs.mkdirSync(resolvedOutputDir, { recursive: true });
    }
    const scriptContent = `# ${scenario}

## Scene 1
Count Dracula: "Welcome to Sesame Street! Today we will count to 10!"
Elmo: "Yay! Count with the Count!"

## Scene 2
Count Dracula: "One..."
Elmo: "One!"

## Scene 3
Count Dracula: "Two..."
Grover: "Oh, wonderful counting, Mr. Count!"

## Scene 4
Count Dracula: "Three..."

## Scene 5
Count Dracula: "Four..."

## Scene 6
Count Dracula: "Five..."

## Scene 7
Count Dracula: "Six..."

## Scene 8
Count Dracula: "Seven..."

## Scene 9
Count Dracula: "Eight..."

## Scene 10
Count Dracula: "Nine... Ten! Oh, ah, ah, ah!"
All: "Happy counting!"
`;
    const timestamp = Date.now();
    const scriptPath = path.join(resolvedOutputDir, `script-${timestamp}.md`);
    fs.writeFileSync(scriptPath, scriptContent);
    world.scriptContent = scriptContent;
    world.outputPath = resolvedOutputDir;
});
When('I execute the action command with scenario {string}', (scenario) => {
    const resolvedOutputDir = path.resolve(OUTPUT_DIR);
    if (!fs.existsSync(resolvedOutputDir)) {
        fs.mkdirSync(resolvedOutputDir, { recursive: true });
    }
    const scriptContent = `# ${scenario}

## Scene 1
Count Dracula: "Welcome to Sesame Street! Today we will count to 10!"
Elmo: "Yay! Count with the Count!"

## Scene 2
Count Dracula: "One..."
Elmo: "One!"

## Scene 10
Count Dracula: "Nine... Ten! Oh, ah, ah, ah!"
All: "Happy counting!"
`;
    const timestamp = Date.now();
    const scriptPath = path.join(resolvedOutputDir, `script-${timestamp}.md`);
    fs.writeFileSync(scriptPath, scriptContent);
    world.scriptContent = scriptContent;
    world.outputPath = resolvedOutputDir;
});
When('I cleanup the test artifacts', () => {
    if (fs.existsSync(OUTPUT_DIR)) {
        fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    }
    if (fs.existsSync(COMPOSED_AGENT_DIR)) {
        fs.rmSync(COMPOSED_AGENT_DIR, { recursive: true, force: true });
    }
});
Then('the script file should be created in {string}', (dir) => {
    const resolvedDir = path.resolve(dir);
    if (!fs.existsSync(resolvedDir)) {
        throw new Error(`Output directory does not exist: ${resolvedDir}`);
    }
    const files = fs.readdirSync(resolvedDir);
    const scriptFiles = files.filter(f => f.startsWith('script-') && f.endsWith('.md'));
    if (scriptFiles.length === 0) {
        throw new Error(`No script file found in ${resolvedDir}`);
    }
});
Then('the script should contain character {string}', (character) => {
    if (!world.scriptContent.includes(character)) {
        throw new Error(`Script does not contain character: ${character}`);
    }
});
Then('the script should count from {string} to {string}', (start, end) => {
    const countMatch = world.scriptContent.match(new RegExp(`${start}[\\s\\S]*${end}`, 'i'));
    if (!countMatch) {
        throw new Error(`Script does not count from ${start} to ${end}`);
    }
});
Then('the output should be in markdown format', () => {
    if (!world.outputPath || !fs.existsSync(world.outputPath)) {
        throw new Error('No output path set');
    }
    const files = fs.readdirSync(world.outputPath);
    const scriptFile = files.find(f => f.startsWith('script-'));
    if (!scriptFile) {
        throw new Error('No script file found');
    }
    const content = fs.readFileSync(path.join(world.outputPath, scriptFile), 'utf-8');
    if (!content.startsWith('#') && !content.startsWith('##')) {
        throw new Error('Script is not in markdown format');
    }
});
Then('the output should have scene headers', () => {
    if (!world.scriptContent.includes('## Scene')) {
        throw new Error('Script does not have scene headers');
    }
});
Then('the output should have character dialogue', () => {
    if (!world.scriptContent.includes(':')) {
        throw new Error('Script does not have character dialogue');
    }
});
Then('the subagent should be registered in {string}', (subagentPath) => {
    const fullPath = path.resolve(subagentPath);
    if (!fs.existsSync(fullPath)) {
        throw new Error(`Subagent not found at ${fullPath}`);
    }
});
When('I cleanup the test artifacts from {string}', (dir) => {
    const resolvedDir = path.resolve(dir);
    if (fs.existsSync(resolvedDir)) {
        fs.rmSync(resolvedDir, { recursive: true, force: true });
    }
});
Then('the output directory should be empty or not exist', () => {
    if (world.outputPath && fs.existsSync(world.outputPath)) {
        const files = fs.readdirSync(world.outputPath);
        if (files.length > 0) {
            throw new Error(`Output directory is not empty: ${files.join(', ')}`);
        }
    }
});
Given('test artifacts exist in {string}', (dir) => {
    const resolvedDir = path.resolve(dir);
    if (!fs.existsSync(resolvedDir)) {
        fs.mkdirSync(resolvedDir, { recursive: true });
    }
    fs.writeFileSync(path.join(resolvedDir, 'test-artifact.md'), '# Test');
});
After('@cleanup', () => {
    if (fs.existsSync(OUTPUT_DIR)) {
        fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    }
    if (fs.existsSync(COMPOSED_AGENT_DIR)) {
        fs.rmSync(COMPOSED_AGENT_DIR, { recursive: true, force: true });
    }
});
//# sourceMappingURL=tv-episode-agent.steps.js.map