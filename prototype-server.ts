import { createOpencode, createOpencodeClient } from "@opencode-ai/sdk";
import os from "node:os";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  getConfig,
  addProject,
  addServer,
  addSession,
  addMcp,
  getMcps,
  initializeConfig,
} from "./src/config-manager.js";
import type {
  ProjectConfig,
  ServerConfig,
  SessionConfig,
  McpConfig,
} from "./src/config-manager.js";

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "127.0.0.1";
}

interface ProjectMetadata {
  root: string;
  name: string;
  scripts: Record<string, string>;
}

interface Worktree {
  path: string;
  branch: string;
}

interface McpStatus {
  status: string;
  error?: string;
}

async function getCurrentBranch(projectRoot: string): Promise<string> {
  return new Promise((resolve) => {
    const proc = spawn("git", ["branch", "--show-current"], {
      cwd: projectRoot,
      shell: true,
    });
    let output = "";
    proc.stdout.on("data", (data) => (output += data));
    proc.on("close", () => resolve(output.trim() || "main"));
  });
}

async function getWorktrees(projectRoot: string): Promise<Worktree[]> {
  return new Promise((resolve) => {
    const proc = spawn("git", ["worktree", "list", "--porcelain"], {
      cwd: projectRoot,
      shell: true,
    });
    let output = "";
    proc.stdout.on("data", (data) => (output += data));
    proc.on("close", () => {
      const worktrees: Worktree[] = [];
      const entries = output.split("\n\n").filter(Boolean);

      for (const entry of entries) {
        const pathMatch = entry.match(/^worktree (.+)$/m);
        const branchMatch = entry.match(/^branch refs\/heads\/(.+)$/m);

        if (pathMatch && branchMatch) {
          worktrees.push({
            path: pathMatch[1] ?? "",
            branch: branchMatch[1] ?? "",
          });
        }
      }

      resolve(worktrees);
    });
  });
}

async function createRemoteSession(
  fetch: typeof import("node-fetch").default,
  remoteUrl: string,
  title: string,
  parentId?: string,
) {
  const resp = await fetch(`${remoteUrl}/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, parentID: parentId }),
  });
  if (resp.ok) {
    const data = await resp.json();
    return data;
  }
  return null;
}

async function checkMcpStatus(
  fetch: typeof import("node-fetch").default,
  remoteUrl: string,
): Promise<Record<string, McpStatus>> {
  try {
    const resp = await fetch(`${remoteUrl}/mcp`);
    if (resp.ok) {
      const data = (await resp.json()) as Record<string, McpStatus>;
      return data;
    }
  } catch {
    // nop
  }
  return {};
}

async function registerMcp(
  fetch: typeof import("node-fetch").default,
  remoteUrl: string,
  name: string,
  url: string,
  projectMetadata: ProjectMetadata,
): Promise<McpStatus> {
  const postBody = {
    name,
    config: {
      type: "remote",
      url,
      enabled: true,
    },
    projects: [projectMetadata],
  };

  const resp = await fetch(`${remoteUrl}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(postBody),
  });

  if (resp.ok) {
    const data = (await resp.json()) as Record<string, McpStatus> | null;
    if (data) {
      return data[name] || { status: "unknown" };
    }
  }

  return { status: "failed", error: "Registration request failed" };
}

async function scanProjectMetadata(
  projectRoot: string,
): Promise<ProjectMetadata> {
  const packageJsonPath = join(projectRoot, "package.json");

  try {
    const content = await readFile(packageJsonPath, "utf-8");
    const pkg: unknown = JSON.parse(content);
    if (typeof pkg === 'object' && pkg !== null) {
      const p = pkg as { name?: string; scripts?: Record<string, string> };
      return {
        root: projectRoot,
        name: p.name || "unnamed",
        scripts: p.scripts || {},
      };
    }
  } catch {
    // ignored
  }

  return {
    root: projectRoot,
    name: "unknown",
    scripts: {},
  };
}

interface Project {
  name: string;
  root: string;
}

const STAGING_PORT = 7001;
const DEV_PORT = 7015;

// Load projects from config
const config = initializeConfig();
const PROJECTS: Project[] = config.projects.map((p) => ({ name: p.name, root: p.root }));

function buildMcpConfig(
  opencodeUrl: string,
  projects: Project[],
): Record<string, any> {
  const mcpConfig: Record<string, any> = {};

  for (const proj of projects) {
    const safeName = proj.name.replace(/[^a-z0-9]/gi, "-");
    if (!proj.root) {
      throw new Error(`Project root is undefined for project: ${proj.name}`);
    }
    const commandArray = [
      "npx",
      "tsx",
      "./mcp-wrapper.ts",
      "--opencode-url",
      opencodeUrl,
      "--mcp-type",
      "standard",
    ];
    if (proj.root) {
      commandArray.push("--project-root");
      commandArray.push(proj.root);
    }

    mcpConfig[`${safeName}-sensitive`] = {
      type: "local",
      command: commandArray,
    };
  }

  return mcpConfig;
}

async function startStagingServer(): Promise<void> {
  console.log("=== Starting STAGING server (port 7001) ===\n");

  try {
    // If no projects configured, use current directory
    let projectRoots = PROJECTS;
    if (projectRoots.length === 0) {
      projectRoots = [{ name: "default", root: process.cwd() }];
      console.log("No projects configured, using current directory");
      // Add default project to config
      addProject({ name: "default", root: process.cwd(), scripts: {} });
    }

    // Scan metadata for each project
    const allMetadata = await Promise.all(
      projectRoots.map(async (proj) => {
        const metadata = await scanProjectMetadata(proj.root);
        // Update config with scanned metadata
        addProject({ name: proj.name, root: proj.root, scripts: metadata.scripts });
        return { ...metadata, projectName: proj.name, projectRoot: proj.root };
      }),
    );

    for (const m of allMetadata) {
      console.log(`Project: ${m.projectName} (${m.root})`);
      console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
    }

    const opencodeUrl = `http://127.0.0.1:${STAGING_PORT}`;

    // Start OpenCode server with MCP wrappers for each project
    const opencodeInstance = await createOpencode({
      hostname: "0.0.0.0",
      port: STAGING_PORT,
      config: {
        mcp: buildMcpConfig(opencodeUrl, projectRoots),
      },
    });

    // Add server to config
    addServer({
      name: "staging",
      type: "local",
      url: opencodeInstance.server.url,
      port: STAGING_PORT,
      hostname: "0.0.0.0",
      enabled: true,
    });

    console.log(`\nStaging OpenCode server running at: ${opencodeInstance.server.url}`);
    console.log(
      `MCP wrappers started for ${projectRoots.length} project(s) via stdio`
    );

    for (const m of allMetadata) {
      console.log(`Project: ${m.projectName} (${m.root})`);
      console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
    }
  
    // Keep process running
    process.on("SIGINT", () => {
      console.log("\nShutting down...");
      process.exit(0);
    });
  } catch (error) {
    console.error("Error starting staging server:", error);
  }
}

async function startDevServer(): Promise<void> {
  console.log("=== Starting DEV server (port 7005) ===\n");

  try {
    // If no projects configured, use current directory
    let projectRoots = PROJECTS;
    if (projectRoots.length === 0) {
      projectRoots = [{ name: "default", root: process.cwd() }];
      console.log("No projects configured, using current directory");
      // Add default project to config
      addProject({ name: "default", root: process.cwd(), scripts: {} });
    }

    // Scan metadata for each project
    const allMetadata = await Promise.all(
      projectRoots.map(async (proj) => {
        const metadata = await scanProjectMetadata(proj.root);
        // Update config with scanned metadata
        addProject({ name: proj.name, root: proj.root, scripts: metadata.scripts });
        return { ...metadata, projectName: proj.name, projectRoot: proj.root };
      }),
    );

    for (const m of allMetadata) {
      console.log(`Project: ${m.projectName} (${m.root})`);
      console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
    }

    const opencodeUrl = `http://127.0.0.1:${DEV_PORT}`;

    // Start OpenCode server with MCP wrappers for each project
    const opencode = await createOpencode({
      hostname: "0.0.0.0",
      port: DEV_PORT,
      config: {
        mcp: buildMcpConfig(opencodeUrl, projectRoots),
      },
    });

    // Add server to config
    addServer({
      name: "dev",
      type: "local",
      url: opencode.server.url,
      port: DEV_PORT,
      hostname: "0.0.0.0",
      enabled: true,
    });

    console.log(`\nDev OpenCode server running at: ${opencode.server.url}`);
    console.log(
      `MCP wrappers started for ${projectRoots.length} project(s) via stdio`
    );

    // Spawn control MCP separately with HTTP (--debug) for remote registration
    const controlMcpProc = spawn(
      "npx",
      [
        "tsx",
        "./control-mcp-wrapper.ts",
        "--debug",
        "--opencode-url",
        `http://127.0.0.1:${DEV_PORT}`,
        "--mcp-port",
        String(DEV_PORT + 3),
        "--remote-url",
        "http://192.168.1.30:7000",
      ],
      {
        stdio: "inherit",
      },
    );
    console.log(`Control MCP started with HTTP on port ${DEV_PORT + 3}`);

    // Wait for control MCP to be ready
    await new Promise((r) => setTimeout(r, 3000));

    // Use the first metadata for registration
    const metadata = allMetadata.length > 0 
      ? allMetadata[0]! 
      : { root: process.cwd(), name: "default", scripts: {} };

    // Register control MCP with remote for dynamic MCP functionality
    const fetch = (await import("node-fetch")).default;
    const localIp = getLocalIp();

    const controlMcpUrl = `http://${localIp}:${DEV_PORT + 3}/mcp`;
    const controlPostBody = {
      name: "dev-runtime-control",
      config: {
        type: "remote",
        url: controlMcpUrl,
        enabled: true,
      },
      projects: [metadata],
    };

    const controlResp = await fetch("http://192.168.1.30:7000/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(controlPostBody),
    });

    if (controlResp.ok) {
    const controlData = (await controlResp.json()) as Record<string, { status: string; error?: string }>;
    const controlStatus = controlData["dev-runtime-control"];

    if (controlStatus?.status === "connected") {
      console.log("✓ Dev Control MCP registered and connected");
      console.log(`  - Service: dev-runtime-control`);
      console.log(`  - URL: ${controlMcpUrl}`);
    } else if (controlStatus?.status === "failed") {
      console.log("⚠ Dev Control MCP registration dropped");
      console.log(`  - Reason: ${controlStatus.error || "Unknown error"}`);
    } else {
      console.log("⚠ Dev Control MCP status unknown");
    }
    } else {
      console.log("⚠ Dev Control MCP registration failed");
    }

    console.log(`\nProject: ${metadata.name}`);
    console.log(`NPM scripts: ${Object.keys(metadata.scripts).join(", ")}`);

    // Create sessions on remote for current branch
    console.log("\n--- Creating remote sessions ---");

    const currentBranch = await getCurrentBranch(metadata.root);
    console.log(`Current branch: ${currentBranch}`);

    const mainSession = await createRemoteSession(
      fetch,
      "http://192.168.1.30:7000",
      `Project: ${metadata.name} (${currentBranch}) [DEV]`,
    );

    if (mainSession && typeof (mainSession as any).id === "string") {
      console.log(`[32m[1m[39m[22m[49m[90m[22m✓ Created dev session: ${(mainSession as any).id}[39m[22m`);
      
      // Add session to config
      addSession({
        id: (mainSession as any).id,
        title: `Project: ${metadata.name} (${currentBranch}) [DEV]`,
        serverName: "dev",
        projectId: metadata.name,
        createdAt: new Date(),
      });
    }

    // Start reconnection monitoring for dev control MCP
    console.log("\n--- Starting reconnection monitor ---");
    console.log("Monitoring DEV MCP connections every 30 seconds...");

    const mcpConfigs = [{ name: "dev-runtime-control", url: controlMcpUrl }];

    const reconnectInterval = setInterval(async () => {
      try {
        const status = await checkMcpStatus(fetch, "http://192.168.1.30:7000");

        for (const mcp of mcpConfigs) {
          const mcpStatus = status[mcp.name];

          if (!mcpStatus || mcpStatus.status !== "connected") {
            console.log(
              `[Reconnect] ${mcp.name} is ${mcpStatus?.status || "unknown"} - attempting re-registration...`,
            );

            const postBody = {
              name: mcp.name,
              config: {
                type: "remote",
                url: mcp.url,
                enabled: true,
              },
              projects: [metadata],
            };

    const regResp = await fetch("http://192.168.1.30:7000/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(postBody),
    });

    if (regResp.ok) {
      const regData = (await regResp.json()) as Record<string, { status: string; error?: string }>;
      const newStatus = regData[mcp.name];
      if (newStatus?.status === "connected") {
        console.log(
          `[Reconnect] ✓ ${mcp.name} re-registered successfully`,
        );
      } else {
        console.log(
          `[Reconnect] ⚠ ${mcp.name} re-registration status: ${newStatus?.status || "failed"}`,
        );
      }
    }
          }
        }
      } catch (error) {
        console.log("Error with MCP re-registration:", error);
      }
    }, 30000);

    // Keep process running
    process.on("SIGINT", () => {
      console.log("\nShutting down...");
      clearInterval(reconnectInterval);
      process.exit(0);
    });
  } catch (error) {
    console.error("Error starting dev server:", error);
  }
}

export async function startServer() {
  const mode = process.argv[2] || "staging";

  if (mode === "dev") {
    await startDevServer();
  } else {
    await startStagingServer();
  }
}

async function main() {
  try {
    await startServer();
  } catch (error) {
    console.error("Fatal error:", error);
  }
}

main();
