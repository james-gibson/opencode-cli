# OpenCode Configuration Manager

The Configuration Manager (`src/config-manager.ts`) is a TypeScript library that manages the complex folder structure required by OpenCode. It provides a centralized way to manage projects, servers, sessions, and MCP configurations.

## Overview

The config manager handles:
- **Projects**: Multiple project directories with their npm scripts
- **Servers**: Local and remote OpenCode server configurations
- **Sessions**: Session management across servers
- **MCP**: Model Context Protocol wrapper configurations

## Installation

The config manager is already part of the project. No additional installation required.

## Usage

### Basic Import

```typescript
import { 
  initializeConfig, 
  getConfig,
  addProject, 
  addServer, 
  addSession, 
  addMcp 
} from './src/config-manager.js';
```

### Initialization

Initialize the configuration (creates `.opencode/config.json`):

```typescript
const config = initializeConfig();
```

### Adding Projects

```typescript
addProject({
  name: 'my-project',
  root: '/path/to/project',
  scripts: {
    start: 'node index.js',
    test: 'jest'
  }
});
```

### Adding Servers

**Local Server:**
```typescript
addServer({
  name: 'local-dev',
  type: 'local',
  url: 'http://localhost:7001',
  port: 7001,
  hostname: 'localhost',
  enabled: true
});
```

**Remote Server:**
```typescript
addServer({
  name: 'production',
  type: 'remote',
  url: 'http://192.168.1.30:7000',
  port: 7000,
  hostname: '192.168.1.30',
  enabled: true
});
```

### Adding MCP Configurations

**Local MCP Wrapper:**
```typescript
addMcp({
  name: 'project-tools',
  type: 'local',
  command: ['npx', 'tsx', './mcp-wrapper.ts', '--project-root', '/path/to/project'],
  enabled: true,
  projects: ['my-project']
});
```

**Remote MCP:**
```typescript
addMcp({
  name: 'runtime-control',
  type: 'remote',
  url: 'http://192.168.1.30:7000/mcp',
  enabled: true,
  projects: ['my-project']
});
```

### Adding Sessions

```typescript
addSession({
  id: 'sess_001',
  title: 'Feature Development',
  serverName: 'local-dev',
  projectId: 'my-project',
  createdAt: new Date(),
  metadata: {
    branch: 'feature/new-ui',
    ticket: 'PROJ-123'
  }
});
```

### Retrieving Data

```typescript
// Get single project
const project = getProject('my-project');

// Get single server
const server = getServer('local-dev');

// Get all sessions
const sessions = getSessions();

// Get all MCPs
const mcps = getMcps();

// Get full config
const fullConfig = getConfig();
```

## Configuration File

The configuration is stored in `.opencode/config.json`:

```json
{
  "version": "1.0.0",
  "projects": [...],
  "servers": [...],
  "sessions": [...],
  "mcps": [...],
  "defaults": {
    "serverName": "local",
    "projectName": "default"
  },
  "metadata": {
    "lastUpdated": "2024-01-01T00:00:00.000Z",
    "autoUpdate": true
  }
}
```

## Running the Demo

Run the demo script to see the config manager in action:

```bash
# Using npm scripts (recommended)
npm run validate          # Run repository validation
npm run check-deps       # Check context dependencies
npm run server           # Start prototype server
npm run server:dev       # Start in dev mode
npm run server:staging   # Start in staging mode
npm run typecheck        # Type-check the project

# Direct execution
node scripts/validate-repo.ts
node scripts/check-context-deps.cjs
```

The demo shows 5 complexity levels:
1. **Simple Single Project**: Basic project and server setup
2. **Multi-Project Setup**: Multiple projects with a remote server
3. **MCP Wrapper Configuration**: Multiple MCP wrappers
4. **Session Management**: Creating and managing sessions
5. **Complex Agent Workflow**: Full production-like setup

## Integration with prototype-server.ts

The config manager integrates with `prototype-server.ts` to:

1. Load projects from config instead of hardcoded arrays
2. Save server and session info to config automatically
3. Track MCP registrations

```typescript
import {
  initializeConfig,
  addProject,
  addServer,
  addSession,
  addMcp
} from './src/config-manager.js';

// Load config on startup
const config = initializeConfig();
const PROJECTS = config.projects.map(p => ({ name: p.name, root: p.root }));
```

## Self-Update Mechanism

The config manager includes a self-update mechanism:

```typescript
import { checkForUpdates, selfUpdate } from './src/config-manager.js';

// Check for updates
const { current, latest, updateAvailable } = await checkForUpdates();

// Run update
await selfUpdate();
```

## Backlog Integration

The config manager integrates with backlog.md for task management:

```typescript
import { registerBacklogTasks } from './src/config-manager.js';

registerBacklogTasks();
```

## Best Practices

1. **Always initialize** before using other functions
2. **Use meaningful names** for projects, servers, and MCPs
3. **Keep metadata** for better tracking
4. **Enable versioning** for migration support
5. **Use the demo script** to understand the flow

## File Structure

```
.opencode/
├── config.json          # Main configuration file
└── config-demo.json    # Demo configuration (from demo script)

src/
├── config-manager.ts    # Main configuration manager
└── ...

scripts/
├── demo-config-manager.ts  # Demo script
├── validate-repo.ts         # Repository validation
└── check-context-deps.cjs # Context dependency checker

package.json             # npm scripts for running commands
```

## API Reference

### Types

- `ProjectConfig`: Project configuration
- `ServerConfig`: Server configuration  
- `SessionConfig`: Session configuration
- `McpConfig`: MCP wrapper configuration
- `ConfigSchema`: Full configuration schema

### Functions

- `initializeConfig()`: Initialize or migrate configuration
- `getConfig()`: Get full configuration
- `updateConfig(updater)`: Update configuration
- `addProject(project)`: Add/update project
- `getProject(name)`: Get project by name
- `addServer(server)`: Add/update server
- `getServer(name)`: Get server by name
- `addSession(session)`: Add session
- `getSessions()`: Get all sessions
- `addMcp(mcp)`: Add/update MCP
- `getMcps()`: Get all MCPs
- `checkForUpdates()`: Check for updates
- `selfUpdate()`: Run self-update
- `registerBacklogTasks()`: Register backlog tasks

## Support

For issues or questions, please refer to the project documentation or open an issue.
