import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

// --- Types ---

export interface ProjectConfig {
  name: string;
  root: string;
  scripts: Record<string, string>;
}

export interface ServerConfig {
  name: string;
  type: "local" | "remote";
  url: string;
  port?: number;
  hostname?: string;
  enabled: boolean;
}

export interface SessionConfig {
  id: string;
  title: string;
  serverName: string;
  projectId?: string;
  createdAt: Date;
  metadata?: Record<string, unknown>;
}

export interface McpConfig {
  name: string;
  type: "local" | "remote";
  command?: string[];
  url?: string;
  enabled: boolean;
  projects: string[]; // Project names
}

export interface KnockKnockKey {
  name: string;
  permissions: {
    mcp_tools: string[];
    agents: string[];
    session?: {
      max_active?: number;
      duration_minutes?: number;
    };
    read_only?: boolean;
    network?: {
      allowed_hosts?: string[];
    };
  };
}

export interface ConfigSchema {
  version: string;
  projects: ProjectConfig[];
  servers: ServerConfig[];
  sessions: SessionConfig[];
  mcps: McpConfig[];
  knock_knock_keys?: Record<string, KnockKnockKey>;
  defaults: {
    serverName: string;
    projectName: string;
  };
  metadata: {
    lastUpdated: Date;
    autoUpdate: boolean;
  };
}

// --- Constants ---

const CONFIG_DIR = join(process.cwd(), ".opencode");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");
const CURRENT_VERSION = "1.0.0";

// --- Helper Functions ---

function ensureConfigDir(): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

function loadConfigFile(): ConfigSchema | null {
  if (!existsSync(CONFIG_FILE)) {
    return null;
  }
  try {
    const content = readFileSync(CONFIG_FILE, "utf-8");
    return JSON.parse(content) as ConfigSchema;
  } catch (error) {
    console.error("Failed to load config file:", error);
    return null;
  }
}

function saveConfigFile(config: ConfigSchema): void {
  ensureConfigDir();
  config.metadata.lastUpdated = new Date();
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

// --- Core Functions ---

export function initializeConfig(): ConfigSchema {
  const existing = loadConfigFile();
  if (existing) {
    return migrateConfig(existing);
  }

  const newConfig: ConfigSchema = {
    version: CURRENT_VERSION,
    projects: [],
    servers: [],
    sessions: [],
    mcps: [],
    knock_knock_keys: {
      "default-key": {
        name: "Default Access",
        permissions: {
          mcp_tools: ["*"],
          agents: ["*"],
          session: { max_active: 5, duration_minutes: 480 },
          read_only: false,
        },
      },
      "readonly-key": {
        name: "Read Only Access",
        permissions: {
          mcp_tools: ["echo"],
          agents: [],
          session: { max_active: 3, duration_minutes: 60 },
          read_only: true,
        },
      },
    },
    defaults: {
      serverName: "local",
      projectName: "default",
    },
    metadata: {
      lastUpdated: new Date(),
      autoUpdate: true,
    },
  };

  saveConfigFile(newConfig);
  return newConfig;
}

export function migrateConfig(config: ConfigSchema): ConfigSchema {
  // Simple migration logic: if version is older, update fields
  if (config.version !== CURRENT_VERSION) {
    console.log(`Migrating config from version ${config.version} to ${CURRENT_VERSION}`);
    config.version = CURRENT_VERSION;
    // Add any new required fields here
    if (!config.metadata) {
      config.metadata = { lastUpdated: new Date(), autoUpdate: true };
    }
    if (!config.knock_knock_keys) {
      config.knock_knock_keys = {
        "default-key": {
          name: "Default Access",
          permissions: {
            mcp_tools: ["*"],
            agents: ["*"],
            session: { max_active: 5, duration_minutes: 480 },
            read_only: false,
          },
        },
        "readonly-key": {
          name: "Read Only Access",
          permissions: {
            mcp_tools: ["echo"],
            agents: [],
            session: { max_active: 3, duration_minutes: 60 },
            read_only: true,
          },
        },
      };
    }
    saveConfigFile(config);
  }
  return config;
}

export function getConfig(): ConfigSchema {
  return loadConfigFile() || initializeConfig();
}

export function updateConfig(updater: (config: ConfigSchema) => void): void {
  const config = getConfig();
  updater(config);
  saveConfigFile(config);
}

// --- Project Management ---

export function addProject(project: ProjectConfig): void {
  updateConfig((config) => {
    const existingIndex = config.projects.findIndex((p) => p.name === project.name);
    if (existingIndex >= 0) {
      config.projects[existingIndex] = project;
    } else {
      config.projects.push(project);
    }
  });
}

export function getProject(name: string): ProjectConfig | undefined {
  const config = getConfig();
  return config.projects.find((p) => p.name === name);
}

// --- Server Management ---

export function addServer(server: ServerConfig): void {
  updateConfig((config) => {
    const existingIndex = config.servers.findIndex((s) => s.name === server.name);
    if (existingIndex >= 0) {
      config.servers[existingIndex] = server;
    } else {
      config.servers.push(server);
    }
  });
}

export function getServer(name: string): ServerConfig | undefined {
  const config = getConfig();
  return config.servers.find((s) => s.name === name);
}

// --- Session Management ---

export function addSession(session: SessionConfig): void {
  updateConfig((config) => {
    config.sessions.push(session);
  });
}

export function getSessions(): SessionConfig[] {
  const config = getConfig();
  return config.sessions;
}

// --- MCP Management ---

export function addMcp(mcp: McpConfig): void {
  updateConfig((config) => {
    const existingIndex = config.mcps.findIndex((m) => m.name === mcp.name);
    if (existingIndex >= 0) {
      config.mcps[existingIndex] = mcp;
    } else {
      config.mcps.push(mcp);
    }
  });
}

export function getMcps(): McpConfig[] {
  const config = getConfig();
  return config.mcps;
}

// --- Self-Update Mechanism ---

export async function checkForUpdates(): Promise<{ current: string; latest: string; updateAvailable: boolean }> {
  return new Promise((resolve) => {
    const proc = spawn("npm", ["view", "backlog.md", "version"], {
      shell: true,
    });
    let output = "";
    proc.stdout.on("data", (data) => (output += data));
    proc.on("close", () => {
      const latest = output.trim();
      const current = CURRENT_VERSION;
      const updateAvailable = latest !== current && latest !== "";
      resolve({ current, latest, updateAvailable });
    });
  });
}

export async function selfUpdate(): Promise<void> {
  console.log("Checking for script updates...");
  const { updateAvailable, latest } = await checkForUpdates();
  if (updateAvailable) {
    console.log(`Update available: ${latest}. Running update...`);
    // In a real scenario, this would pull the latest script from git or npm
    // For now, we'll just log the action
    console.log("Self-update mechanism triggered (simulated).");
  } else {
    console.log("Script is up to date.");
  }
}

// --- CLI Integration ---

export function registerBacklogTasks(): void {
  // This function would integrate with the backlog.md CLI
  // For example, it could create tasks for configuration updates or server management
  console.log("Registering backlog tasks...");
  // Example: backlog task create "Update OpenCode Config" -d "Ensure config is up to date" --ac "Config validated" -l config --priority medium
}

// --- Main Execution ---

export function runCLI() {
  const config = initializeConfig();
  console.log("Config initialized:", config);
  registerBacklogTasks();
}

// Allow running directly for testing
// runCLI();
