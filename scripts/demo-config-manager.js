#!/usr/bin/env node
/**
 * Demo script for config-manager
 *
 * This script demonstrates the config-manager working in the full flow
 * with various levels of complexity.
 *
 * Each complexity level is written to a separate JSON file for review.
 */
import { initializeConfig, getConfig, addProject, addServer, addSession, addMcp, getProject } from '../src/config-manager.js';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
// Configuration constants
const CONFIG_DIR = join(process.cwd(), '.opencode');
const DEMO_CONFIGS_DIR = join(CONFIG_DIR, 'demo-configs');
// Demo helpers
function logSection(title) {
    console.log("\n" + "=".repeat(60));
    console.log("  " + title);
    console.log("=".repeat(60));
}
function logJson(label, data) {
    console.log("\n--- " + label + " ---");
    console.log(JSON.stringify(data, null, 2));
}
function saveConfig(name, data) {
    const filepath = join(DEMO_CONFIGS_DIR, name + ".json");
    writeFileSync(filepath, JSON.stringify(data, null, 2));
    console.log("Saved: " + filepath);
}
// Ensure demo configs directory exists
function ensureDemoDir() {
    if (!existsSync(DEMO_CONFIGS_DIR)) {
        mkdirSync(DEMO_CONFIGS_DIR, { recursive: true });
    }
}
// Complexity Level 1: Simple single project
function demoSimpleProject() {
    logSection("COMPLEXITY LEVEL 1: Simple Single Project");
    const simpleProject = {
        name: 'my-simple-app',
        root: '/Users/james/projects/simple-app',
        scripts: {
            start: 'node index.js',
            test: 'jest'
        }
    };
    addProject(simpleProject);
    console.log("Added simple project: " + simpleProject.name);
    const localServer = {
        name: 'local-dev',
        type: 'local',
        url: 'http://localhost:7001',
        port: 7001,
        hostname: 'localhost',
        enabled: true
    };
    addServer(localServer);
    console.log("Added local server: " + localServer.name);
    const proj = getProject('my-simple-app');
    console.log("Retrieved project: " + proj?.name);
    saveConfig('level-1-simple-project', {
        description: 'Level 1: Simple single project with local server',
        config: getConfig()
    });
}
// Complexity Level 2: Multi-project setup
function demoMultiProject() {
    logSection("COMPLEXITY LEVEL 2: Multi-Project Setup");
    const projects = [
        {
            name: 'frontend-react',
            root: '/Users/james/projects/frontend',
            scripts: { dev: 'vite', build: 'vite build', test: 'vitest' }
        },
        {
            name: 'backend-api',
            root: '/Users/james/projects/backend',
            scripts: { dev: 'nodemon server.js', start: 'node server.js', migrate: 'knex migrate:latest' }
        },
        {
            name: 'shared-lib',
            root: '/Users/james/projects/shared',
            scripts: { build: 'tsc', test: 'jest' }
        }
    ];
    projects.forEach(p => addProject(p));
    console.log("Added " + projects.length + " projects");
    const remoteServer = {
        name: 'production-remote',
        type: 'remote',
        url: 'http://192.168.1.30:7000',
        port: 7000,
        hostname: '192.168.1.30',
        enabled: true
    };
    addServer(remoteServer);
    console.log("Added remote server: " + remoteServer.name);
    saveConfig('level-2-multi-project', {
        description: 'Level 2: Multi-project setup with remote server',
        config: getConfig()
    });
}
// Complexity Level 3: MCP wrapper configuration
function demoMcpConfiguration() {
    logSection("COMPLEXITY LEVEL 3: MCP Wrapper Configuration");
    const mcps = [
        {
            name: 'frontend-tools',
            type: 'local',
            command: ['npx', 'tsx', './mcp-wrapper.ts', '--project-root', '/Users/james/projects/frontend'],
            enabled: true,
            projects: ['frontend-react']
        },
        {
            name: 'backend-tools',
            type: 'local',
            command: ['npx', 'tsx', './mcp-wrapper.ts', '--project-root', '/Users/james/projects/backend'],
            enabled: true,
            projects: ['backend-api']
        },
        {
            name: 'remote-runtime-control',
            type: 'remote',
            url: 'http://192.168.1.30:7000/mcp',
            enabled: true,
            projects: ['frontend-react', 'backend-api', 'shared-lib']
        }
    ];
    mcps.forEach(m => addMcp(m));
    console.log("Added " + mcps.length + " MCP configurations");
    saveConfig('level-3-mcp-config', {
        description: 'Level 3: MCP wrapper configuration',
        config: getConfig()
    });
}
// Complexity Level 4: Session management
function demoSessionManagement() {
    logSection("COMPLEXITY LEVEL 4: Session Management");
    const sessions = [
        {
            id: 'sess_001',
            title: 'Frontend Feature Development',
            serverName: 'local-dev',
            projectId: 'frontend-react',
            createdAt: new Date(),
            metadata: { branch: 'feature/new-ui', ticket: 'PROJ-123' }
        },
        {
            id: 'sess_002',
            title: 'Backend API Debugging',
            serverName: 'local-dev',
            projectId: 'backend-api',
            createdAt: new Date(),
            metadata: { branch: 'fix/auth-endpoint', ticket: 'PROJ-456' }
        },
        {
            id: 'sess_003',
            title: 'Production Issue Investigation',
            serverName: 'production-remote',
            projectId: 'shared-lib',
            createdAt: new Date(),
            metadata: { environment: 'production', severity: 'high' }
        }
    ];
    sessions.forEach(s => addSession(s));
    console.log("Added " + sessions.length + " sessions");
    saveConfig('level-4-sessions', {
        description: 'Level 4: Session management',
        config: getConfig()
    });
}
// Complexity Level 5: Complex agent workflow
function demoComplexAgentWorkflow() {
    logSection("COMPLEXITY LEVEL 5: Complex Agent Workflow");
    const agentProjects = [
        {
            name: 'opencode-cli',
            root: '/Users/james/src/prototypes/opencode-cli',
            scripts: { start: 'node ./bin/ocd.mjs', dev: 'tsx watch src/cli.ts', typecheck: 'tsc --noEmit' }
        },
        {
            name: 'mcp-server',
            root: '/Users/james/projects/mcp-server',
            scripts: { start: 'node dist/server.js', dev: 'nodemon dist/server.js', build: 'tsc' }
        },
        {
            name: 'context-library',
            root: '/Users/james/projects/context-library',
            scripts: { test: 'vitest', build: 'tsc', lint: 'eslint src/' }
        }
    ];
    agentProjects.forEach(p => addProject(p));
    console.log("Added " + agentProjects.length + " agent projects");
    const servers = [
        { name: 'staging', type: 'local', url: 'http://localhost:7001', port: 7001, hostname: '0.0.0.0', enabled: true },
        { name: 'development', type: 'local', url: 'http://localhost:7015', port: 7015, hostname: '0.0.0.0', enabled: true },
        { name: 'production', type: 'remote', url: 'http://192.168.1.30:7000', port: 7000, hostname: '192.168.1.30', enabled: true }
    ];
    servers.forEach(s => addServer(s));
    console.log("Added " + servers.length + " servers");
    const agentMcps = [
        { name: 'cli-control', type: 'local', command: ['npx', 'tsx', './control-mcp-wrapper.ts', '--debug'], enabled: true, projects: ['opencode-cli'] },
        { name: 'server-runtime', type: 'remote', url: 'http://localhost:7018/mcp', enabled: true, projects: ['mcp-server'] },
        { name: 'context-tools', type: 'local', command: ['npx', 'tsx', './mcp-wrapper.ts', '--project-root', '/Users/james/projects/context-library'], enabled: true, projects: ['context-library'] },
        { name: 'cross-project-orchestration', type: 'remote', url: 'http://192.168.1.30:7000/mcp', enabled: true, projects: ['opencode-cli', 'mcp-server', 'context-library'] }
    ];
    agentMcps.forEach(m => addMcp(m));
    console.log("Added " + agentMcps.length + " MCP configurations");
    saveConfig('level-5-complex-agent', {
        description: 'Level 5: Complex agent workflow with multiple servers and MCPs',
        config: getConfig()
    });
}
// Additional useful config variations
function demoConfigVariations() {
    logSection("ADDITIONAL CONFIG VARIATIONS");
    // Variation 1: Minimal config
    const minimalConfig = {
        version: "1.0.0",
        projects: [{ name: "minimal", root: "/tmp/minimal", scripts: {} }],
        servers: [],
        sessions: [],
        mcps: [],
        defaults: { serverName: "local", projectName: "minimal" },
        metadata: { lastUpdated: new Date(), autoUpdate: true }
    };
    saveConfig('variation-1-minimal', minimalConfig);
    console.log("Saved minimal config variation");
    // Variation 2: Remote-only config
    const remoteOnlyConfig = {
        version: "1.0.0",
        projects: [{ name: "web-app", root: "/projects/web", scripts: { dev: "next dev" } }],
        servers: [{ name: "prod", type: "remote", url: "https://api.example.com", enabled: true }],
        sessions: [],
        mcps: [],
        defaults: { serverName: "prod", projectName: "web-app" },
        metadata: { lastUpdated: new Date(), autoUpdate: false }
    };
    saveConfig('variation-2-remote-only', remoteOnlyConfig);
    console.log("Saved remote-only config variation");
    // Variation 3: Full stack with all features
    const fullStackConfig = {
        version: "1.0.0",
        projects: [
            { name: "web", root: "/projects/web", scripts: { dev: "next dev", build: "next build" } },
            { name: "api", root: "/projects/api", scripts: { dev: "go run main.go", test: "go test" } },
            { name: "worker", root: "/projects/worker", scripts: { start: "python worker.py" } }
        ],
        servers: [
            { name: "local", type: "local", url: "http://localhost:7001", port: 7001, hostname: "localhost", enabled: true },
            { name: "staging", type: "remote", url: "http://staging.example.com", enabled: true },
            { name: "prod", type: "remote", url: "http://prod.example.com", enabled: true }
        ],
        sessions: [
            { id: "s1", title: "Web Feature", serverName: "local", projectId: "web", createdAt: new Date() },
            { id: "s2", title: "API Fix", serverName: "staging", projectId: "api", createdAt: new Date() }
        ],
        mcps: [
            { name: "web-tools", type: "local", command: ["npx", "tsx", "./mcp-wrapper.ts"], enabled: true, projects: ["web"] },
            { name: "api-tools", type: "local", command: ["go", "run", "./mcp.go"], enabled: true, projects: ["api"] },
            { name: "monitoring", type: "remote", url: "http://monitoring.example.com/mcp", enabled: true, projects: ["web", "api", "worker"] }
        ],
        defaults: { serverName: "local", projectName: "web" },
        metadata: { lastUpdated: new Date(), autoUpdate: true }
    };
    saveConfig('variation-3-full-stack', fullStackConfig);
    console.log("Saved full-stack config variation");
}
// Main execution
async function main() {
    console.log("\nConfig Manager Demo - Full Flow Demonstration");
    console.log("=".repeat(60));
    ensureDemoDir();
    console.log("\nInitializing fresh configuration...");
    initializeConfig();
    demoSimpleProject();
    demoMultiProject();
    demoMcpConfiguration();
    demoSessionManagement();
    demoComplexAgentWorkflow();
    demoConfigVariations();
    logSection("FINAL CONFIGURATION STATE");
    const finalConfig = getConfig();
    logJson("Projects", finalConfig.projects);
    logJson("Servers", finalConfig.servers);
    logJson("Sessions", finalConfig.sessions);
    logJson("MCPs", finalConfig.mcps);
    logJson("Defaults", finalConfig.defaults);
    logJson("Metadata", finalConfig.metadata);
    const DEMO_CONFIG_FILE = join(CONFIG_DIR, 'demo-config.json');
    writeFileSync(DEMO_CONFIG_FILE, JSON.stringify(finalConfig, null, 2));
    console.log("\nDemo configuration saved to: " + DEMO_CONFIG_FILE);
    logSection("CONFIG FILES GENERATED");
    console.log("" +
        "\nThe following JSON config files have been generated for review:\n" +
        "\n.opencode/demo-configs/\n" +
        "  level-1-simple-project.json    - Simple single project\n" +
        "  level-2-multi-project.json    - Multi-project setup\n" +
        "  level-3-mcp-config.json      - MCP wrapper configuration\n" +
        "  level-4-sessions.json        - Session management\n" +
        "  level-5-complex-agent.json   - Complex agent workflow\n" +
        "  variation-1-minimal.json     - Minimal config example\n" +
        "  variation-2-remote-only.json  - Remote-only setup\n" +
        "  variation-3-full-stack.json   - Full stack with all features\n" +
        "\n.opencode/\n" +
        "  demo-config.json              - Final combined config\n" +
        "\nUse these files to understand different configuration complexities\n" +
        "and as templates for your own projects.\n");
    console.log("\nDemo completed successfully!");
}
main().catch(console.error);
//# sourceMappingURL=demo-config-manager.js.map