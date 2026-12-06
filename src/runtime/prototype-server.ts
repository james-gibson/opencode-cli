import { createOpencodeClient } from "@opencode-ai/sdk";
import os from "node:os";
import { spawn, ChildProcess } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  getConfig,
  addProject,
  addServer,
  addSession,
  addMcp,
  getMcps,
  initializeConfig,
} from "../config-manager.js";
import type {
  ProjectConfig,
  ServerConfig,
  SessionConfig,
  McpConfig,
} from "../config-manager.js";
import {
  BACKLOG_BROWSER_PORT_COUNT,
  BACKLOG_BROWSER_START_PORT,
  CONTROL_MCP_PORT,
  DEV_PORT,
  getStatusPorts,
  JOIN_SERVER_PORT,
  REMOTE_SERVER_URL,
  STAGING_PORT,
} from "../port-config.js";

type CleanupTask = () => void | Promise<void>;

function createCleanupManager() {
  const tasks: CleanupTask[] = [];
  let cleanedUp = false;

  return {
    add(task: CleanupTask) {
      tasks.push(task);
    },
    async run() {
      if (cleanedUp) {
        return;
      }
      cleanedUp = true;
      for (const task of tasks.reverse()) {
        try {
          await task();
        } catch (error) {
          console.warn("Cleanup step failed:", error);
        }
      }
    },
  };
}

function installShutdownHandlers(cleanup: ReturnType<typeof createCleanupManager>) {
  const handleSignal = (signal: NodeJS.Signals) => {
    void (async () => {
      console.log(`\nReceived ${signal}. Shutting down...`);
      await cleanup.run();
      process.exit(0);
    })();
  };

  process.once("SIGINT", handleSignal);
  process.once("SIGTERM", handleSignal);

  cleanup.add(() => {
    process.removeListener("SIGINT", handleSignal);
    process.removeListener("SIGTERM", handleSignal);
  });
}

function closeServer(server: { close: (callback: (error?: Error) => void) => void }) {
  return new Promise<void>((resolve, reject) => {
    server.close((error?: Error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

async function resolveOpencodeBinary(): Promise<string> {
  const candidates = [
    join(process.cwd(), "node_modules", "opencode-ai", "bin", ".opencode"),
    join(process.cwd(), "node_modules", "opencode-ai", "bin", "opencode"),
  ];

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // try the next candidate
    }
  }

  return "opencode";
}

async function createManagedOpencode(options: {
  hostname: string;
  port: number;
  config: Record<string, any>;
  timeout?: number;
}) {
  const binary = await resolveOpencodeBinary();
  const timeout = options.timeout ?? 5000;
  const args = ["serve", `--hostname=${options.hostname}`, `--port=${options.port}`];
  
  const env: Record<string, string> = {
    ...process.env,
    OPENCODE_CONFIG_CONTENT: JSON.stringify(options.config ?? {}),
  };
  
  if (process.env.OPENCODE_SERVER_PASSWORD) {
    env.OPENCODE_SERVER_PASSWORD = process.env.OPENCODE_SERVER_PASSWORD;
  }
  
  const proc = spawn(binary, args, {
    env,
  });

  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for server to start after ${timeout}ms`));
    }, timeout);
    let output = "";

    const onData = (chunk: Buffer) => {
      output += chunk.toString();
      const lines = output.split("\n");
      for (const line of lines) {
        if (line.startsWith("opencode server listening")) {
          const match = line.match(/on\s+(https?:\/\/[^\s]+)/);
          if (!match) {
            clearTimeout(timer);
            reject(new Error(`Failed to parse server url from output: ${line}`));
            return;
          }
          clearTimeout(timer);
          resolve(match[1]!);
          return;
        }
      }
    };

    proc.stdout?.on("data", onData);
    proc.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      let message = `Server exited with code ${code}`;
      if (output.trim()) {
        message += `\nServer output: ${output}`;
      }
      reject(new Error(message));
    });
    proc.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });

  return {
    client: createOpencodeClient({ baseUrl: url }),
    server: {
      url,
      async close() {
        if (proc.killed || proc.exitCode !== null) {
          return;
        }

        proc.kill("SIGTERM");
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            if (proc.exitCode === null) {
              proc.kill("SIGKILL");
            }
          }, 2000);

          proc.once("exit", () => {
            clearTimeout(timer);
            resolve();
          });
        });
      },
    },
  };
}

// Helper to spawn monitored MCP process
function spawnMonitoredMcp(
  name: string,
  command: string[],
  options: { cwd?: string; env?: Record<string, string> } = {},
  onExit?: (code: number | null, signal: string | null) => void,
): ReturnType<typeof spawn> {
  const cmd = command[0];
  const args = command.slice(1);
  if (!cmd) {
    throw new Error(`No command specified for MCP service '${name}'`);
  }
  const proc: ReturnType<typeof spawn> = spawn(cmd, args, {
    stdio: "inherit",
    ...options,
  } as Parameters<typeof spawn>[2]);

  proc.on('exit', (code: number | null, signal: string | null) => {
    const reason = signal ? `signal: ${signal}` : `code: ${code}`;
    console.log(`\n[MONITOR] MCP service '${name}' terminated (${reason})`);
    onExit?.(code, signal);
  });

  proc.on('error', (err: Error) => {
    console.log(`\n[MONITOR] MCP service '${name}' error: ${err.message}`);
  });

  console.log(`[MONITOR] MCP service '${name}' started (PID: ${proc.pid})`);
  return proc;
}

// Check if a local MCP process is still running by PID
function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// Spawn backlog browser in background
function startBacklogBrowser(): Promise<ReturnType<typeof spawn> | null> {
  const tryPort = (port: number, net: typeof import("node:net")) => {
    return new Promise<boolean>((resolve) => {
      const server = net.createServer();
      server.once("error", () => resolve(false));
      server.once("listening", () => {
        server.close();
        resolve(true);
      });
      server.listen(port);
    });
  };

  return (async () => {
    const net = await import("node:net");
    for (
      let port = BACKLOG_BROWSER_START_PORT;
      port < BACKLOG_BROWSER_START_PORT + BACKLOG_BROWSER_PORT_COUNT;
      port++
    ) {
      try {
        const available = await tryPort(port, net);
        if (!available) {
          continue;
        }
        
        // Start backlog browser without opening browser
        // Use pipe for stdin so npx can read, ignore stdout/stderr
        const proc = spawn("npx", ["backlog", "browser", "--port", String(port), "--no-open"], {
          stdio: ["pipe", "ignore", "ignore"],
          detached: false,
        });
        
        // Give it a moment to start
        await new Promise(r => setTimeout(r, 2000));
        
        // Check if process is still running
        if (proc.exitCode !== null) {
          continue;
        }
        
        return proc;
      } catch {
        // Silent - backlog is optional
      }
    }
    return null;
  })();
}

// Health check for local MCP HTTP server
async function checkLocalMcpHealth(url: string): Promise<boolean> {
  try {
    const fetchModule = await import("node-fetch");
    const fetch = fetchModule.default;
    const resp = await fetch(`${url}/health`, { method: 'GET' });
    return resp.ok;
  } catch {
    return false;
  }
}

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

interface McpMonitorState {
  localRunning: boolean | null;
  remoteStatus: string | null;
  lastError: string | null;
}

async function getCurrentBranch(projectRoot: string): Promise<string> {
  return new Promise((resolve) => {
    const proc = spawn("git", ["branch", "--show-current"], {
      cwd: projectRoot,
    });
    let output = "";
    proc.stdout.on("data", (data) => (output += data));
    proc.on("error", () => resolve("main"));
    proc.on("close", () => resolve(output.trim() || "main"));
  });
}

async function getWorktrees(projectRoot: string): Promise<Worktree[]> {
  return new Promise((resolve) => {
    const proc = spawn("git", ["worktree", "list", "--porcelain"], {
      cwd: projectRoot,
    });
    let output = "";
    proc.stdout.on("data", (data) => (output += data));
    proc.on("error", () => resolve([]));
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

// Load projects from config
const config = initializeConfig();
const PROJECTS: Project[] = config.projects.map((p) => ({ name: p.name, root: p.root }));

function logModePortEntries(mode: "staging" | "dev" | "join-server") {
  console.log("\n--- Active Ports ---");
  for (const entry of getStatusPorts(mode)) {
    console.log(`  - ${entry.label}: ${entry.port} (${entry.kind})`);
  }
}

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

// Join tracking for session sharing
interface JoinEvent {
  sessionId: string;
  timestamp: string;
  remoteAddr: string;
  userAgent: string;
}
const JOIN_EVENTS: JoinEvent[] = [];

// Session agreement state
interface SessionAgreement {
  serverSessionId: string;
  serverSessionTitle: string;
  agreed: boolean;
  agreedAt?: string;
}
let currentAgreement: SessionAgreement | null = null;

// Lightweight HTTP server for session agreement
async function startSessionAgreementServer(port: number): Promise<import("node:http").Server> {
  const http = await import("node:http");
  
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    
    // GET / - Check agreement status
    if (url.pathname === "/" && req.method === "GET") {
      if (currentAgreement) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          agreed: currentAgreement.agreed,
          sessionId: currentAgreement.serverSessionId,
          sessionTitle: currentAgreement.serverSessionTitle,
          agreedAt: currentAgreement.agreedAt || null,
        }));
      } else {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ agreed: false, sessionId: null }));
      }
      return;
    }
    
    // POST / - Agree on session
    if (url.pathname === "/" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
      }
      
      try {
        const { sessionId } = JSON.parse(body);
        
        if (currentAgreement && currentAgreement.serverSessionId === sessionId) {
          currentAgreement.agreed = true;
          currentAgreement.agreedAt = new Date().toISOString();
        }
        
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          agreed: currentAgreement?.serverSessionId === sessionId,
          sessionId: currentAgreement?.serverSessionId || null,
          sessionTitle: currentAgreement?.serverSessionTitle || null,
        }));
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid request body" }));
      }
      return;
    }
    
    res.writeHead(404);
    res.end();
  });
  
  return new Promise((resolve) => {
    server.listen(port, () => {
      if (process.env.VERBOSE === "true") {
        console.log(`[Session Agreement] Listening on port ${port}`);
      }
      resolve(server);
    });
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// MCP Service Management
// ═══════════════════════════════════════════════════════════════════════════

interface McpService {
  name: string;
  pid: number;
  command: string;
  args: string[];
  startedAt: string;
  projectRoot?: string;
  mcpType: "standard" | "sensitive" | "control";
}

// Track running MCP services
const mcpServices: Map<string, McpService> = new Map();

// Start an MCP service for a project
function startMcpService(
  name: string,
  projectRoot: string,
  mcpType: "standard" | "sensitive" = "standard",
  opencodeUrl: string = `http://127.0.0.1:${STAGING_PORT}`,
): McpService | null {
  const existing = mcpServices.get(name);
  if (existing) {
    console.log(`[MCP] Service '${name}' already running (PID: ${existing.pid})`);
    return existing;
  }

  const commandArray = [
    "npx",
    "tsx",
    "./mcp-wrapper.ts",
    "--opencode-url",
    opencodeUrl,
    "--mcp-type",
    mcpType,
    "--project-root",
    projectRoot,
  ];

  const cmd = commandArray[0]!;
  const args = commandArray.slice(1);
  
  const proc: ChildProcess = spawn(cmd, args, {
    cwd: process.cwd(),
    stdio: "ignore",
    detached: false,
  } as Parameters<typeof spawn>[2]);

  const pid = proc.pid;
  if (!pid) {
    console.error(`[MCP] Failed to start service '${name}'`);
    return null;
  }

  const service: McpService = {
    name,
    pid,
    command: cmd,
    args,
    startedAt: new Date().toISOString(),
    projectRoot,
    mcpType,
  };

  mcpServices.set(name, service);

  proc.on("exit", (code: number | null, signal: string | null) => {
    const reason = signal ? `signal: ${signal}` : `code: ${code}`;
    console.log(`[MCP] Service '${name}' terminated (${reason})`);
    mcpServices.delete(name);
  });

  proc.on("error", (err: Error) => {
    console.error(`[MCP] Service '${name}' error: ${err.message}`);
    mcpServices.delete(name);
  });

  console.log(`[MCP] Service '${name}' started (PID: ${pid})`);
  return service;
}

// Stop an MCP service
function stopMcpService(name: string): boolean {
  const service = mcpServices.get(name);
  if (!service) {
    return false;
  }

  try {
    process.kill(service.pid, "SIGTERM");
    console.log(`[MCP] Stopping service '${name}' (PID: ${service.pid})`);
    mcpServices.delete(name);
    return true;
  } catch (err) {
    console.error(`[MCP] Failed to stop '${name}': ${err}`);
    return false;
  }
}

// Get all MCP services
function listMcpServices(): McpService[] {
  return Array.from(mcpServices.values());
}

// Start MCP service management HTTP server
async function startMcpServiceManager(port: number): Promise<import("node:http").Server> {
  const http = await import("node:http");

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    const pathParts = url.pathname.split("/").filter(Boolean);

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    // GET /mcp - List all MCP services
    if (pathParts.length === 0 || (pathParts.length === 1 && pathParts[0] === "mcp")) {
      if (req.method === "GET") {
        const services = listMcpServices();
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          services,
          count: services.length,
        }));
        return;
      }
    }

    // GET /mcp/:name - Get specific service
    if (pathParts.length === 2 && pathParts[0] === "mcp") {
      const name = pathParts[1]!;
      if (req.method === "GET") {
        const service = mcpServices.get(name);
        if (service) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(service));
        } else {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: `Service '${name}' not found` }));
        }
        return;
      }

      // DELETE /mcp/:name - Stop service
      if (req.method === "DELETE") {
        const stopped = stopMcpService(name);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          name,
          stopped,
        }));
        return;
      }
    }

    // POST /mcp/:name - Start service
    if (pathParts.length === 2 && pathParts[0] === "mcp") {
      if (req.method === "POST") {
        const serviceName = pathParts[1]!;
        let body = "";
        for await (const chunk of req) {
          body += chunk;
        }

        try {
          const { projectRoot, mcpType, opencodeUrl } = JSON.parse(body) as {
            projectRoot: string;
            mcpType?: "standard" | "sensitive";
            opencodeUrl?: string;
          };
          const service = startMcpService(serviceName, projectRoot, mcpType, opencodeUrl);

          if (service) {
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify(service));
          } else {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Failed to start service" }));
          }
        } catch {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Invalid request body" }));
        }
        return;
      }
    }

    res.writeHead(404);
    res.end();
  });

  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`[MCP] Service manager running on port ${port}`);
      resolve(server);
    });
  });
}

async function startJoinServer(port: number = JOIN_SERVER_PORT): Promise<import("node:http").Server> {
  const http = await import("http");
  
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${port}`);
    const pathParts = url.pathname.split("/").filter(Boolean);
    
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    
    if (pathParts[0] === "join" && pathParts[1]) {
      const sessionId = pathParts[1];
      const config = initializeConfig();
      const session = config.sessions.find(s => s.id === sessionId);
      
      const joinEvent: JoinEvent = {
        sessionId,
        timestamp: new Date().toISOString(),
        remoteAddr: req.socket.remoteAddress || "unknown",
        userAgent: req.headers["user-agent"] || "unknown",
      };
      JOIN_EVENTS.push(joinEvent);
      
      console.log(`[JOIN] Session '${sessionId}' accessed by ${joinEvent.remoteAddr}`);
      
      if (session) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          success: true,
          session: { id: session.id, title: session.title, projectId: session.projectId, serverName: session.serverName },
          joinedAt: joinEvent.timestamp,
        }));
      } else {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          success: false, error: "Session not found", sessionId,
          availableSessions: config.sessions.map(s => s.id),
        }));
      }
      return;
    }
    
    if (pathParts[0] === "sessions" && req.method === "GET") {
      const config = initializeConfig();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ sessions: config.sessions, count: config.sessions.length }));
      return;
    }
    
    if (pathParts[0] === "joins" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ events: JOIN_EVENTS, count: JOIN_EVENTS.length }));
      return;
    }
    
    // Session agreement endpoint
    // CLI calls this to agree on a session with the server
    if (pathParts[0] === "agree" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
      }
      
      try {
        const { cliSessionId, token } = JSON.parse(body);
        const config = initializeConfig();
        
        // Find the CLI's session
        const cliSession = config.sessions.find(s => s.id === cliSessionId);
        
        // Get active server session (most recent)
        const serverSessions = config.sessions.filter(s => s.serverName === "staging" || s.serverName === "dev");
        const activeSession = serverSessions[serverSessions.length - 1];
        
        if (!activeSession) {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ 
            agreed: false, 
            error: "No active server session",
            cliSessionId 
          }));
          return;
        }
        
        // Check if sessions match or create agreement
        const agreed = cliSessionId === activeSession.id;
        
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          agreed,
          sessionId: activeSession.id,
          sessionTitle: activeSession.title,
          serverName: activeSession.serverName,
          cliSessionId,
          timestamp: new Date().toISOString(),
        }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid request body" }));
      }
      return;
    }
    
    // Check current session agreement status
    if (pathParts[0] === "agree" && req.method === "GET") {
      const config = initializeConfig();
      const serverSessions = config.sessions.filter(s => s.serverName === "staging" || s.serverName === "dev");
      const activeSession = serverSessions[serverSessions.length - 1];
      
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        hasServerSession: !!activeSession,
        sessionId: activeSession?.id || null,
        sessionTitle: activeSession?.title || null,
        serverName: activeSession?.serverName || null,
        availableSessions: config.sessions.map(s => ({ id: s.id, title: s.title, serverName: s.serverName })),
      }));
      return;
    }
    
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", service: "opencode-prototype" }));
      return;
    }
    
    // Knock-knock remote discovery endpoint
    if (url.pathname === "/knock-knock" && req.method === "GET") {
      const callbackUrl = url.searchParams.get("callback-url") || url.searchParams.get("callbackUrl");
      const who = url.searchParams.get("who") || "";
      const punchline = url.searchParams.get("punchline") || "";
      const session = url.searchParams.get("session") || "";
      const format = url.searchParams.get("format") || "gherkin";
      const key = url.searchParams.get("key") || "";
      const config = initializeConfig();
      
      // Look up key permissions
      let keyPermissions: any = null;
      let keyName: string | null = null;
      if (key && config.knock_knock_keys && config.knock_knock_keys[key]) {
        const keyData = config.knock_knock_keys[key];
        keyPermissions = keyData.permissions;
        keyName = keyData.name;
      }
      
      let response: string;
      
      if (!who) {
        // Step 1: "Who's there?"
        response = "Who's there?";
      } else if (!punchline) {
        // Step 2: "[who] who?"
        response = `${who} who?`;
      } else {
        // Step 3: Full intro
        const serverName = config.defaults?.serverName || "opencode-server";
        
        // Filter capabilities based on key permissions
        let allowedTools = ["mcp", "sessions", "join", "skills", "share"];
        let readOnly = false;
        let sessionMax = 5;
        let sessionDuration = 480;
        
        if (keyPermissions) {
          if (keyPermissions.mcp_tools) {
            allowedTools = keyPermissions.mcp_tools.includes("*") 
              ? allowedTools 
              : keyPermissions.mcp_tools;
          }
          if (keyPermissions.read_only !== undefined) {
            readOnly = keyPermissions.read_only;
          }
          if (keyPermissions.session) {
            if (keyPermissions.session.max_active) {
              sessionMax = keyPermissions.session.max_active;
            }
            if (keyPermissions.session.duration_minutes) {
              sessionDuration = keyPermissions.session.duration_minutes;
            }
          }
        }
        
        if (format === "json") {
          const intro: Record<string, any> = {
            knock: { setup: who, punchline },
            remote: {
              name: serverName,
              url: `http://localhost:${port}`,
              uptime_seconds: Math.floor(process.uptime()),
              version: "1.0.0"
            },
            resources: {
              sessions: config.sessions.length,
              projects: config.projects.length
            },
            allowed: {
              mcp_tools: allowedTools,
              agents: keyPermissions?.agents || ["*"],
              read_only: readOnly
            },
            session: session ? {
              id: session,
              join_url: `http://localhost:${port}/join/${session}`,
              max_duration_minutes: sessionDuration,
              read_only: readOnly
            } : null,
            welcome: `${punchline} Welcome to ${serverName}!`
          };
          
          if (key) {
            intro.granted = {
              key,
              key_name: keyName || "Unknown",
              permissions: keyPermissions || { note: "No key provided - full access" }
            };
          }
          
          response = JSON.stringify(intro, null, 2);
        } else {
          // Gherkin format
          const keyInfo = key ? `
  Scenario: Access granted
    Given key "${key}" was provided
    And key name is "${keyName || "Unknown"}"
    Then access is granted with:
      - MCP tools: ${allowedTools.join(", ")}
      - Read only: ${readOnly}
      - Max sessions: ${sessionMax}
      - Max duration: ${sessionDuration} minutes` : "";
          
          response = `Feature: Remote Self-Introduction
  This remote introduces itself with pride

  Scenario: The knock-knock exchange
    Given remote "${serverName}" waits at http://localhost:${port}
    When you knock with "${who}"
    And deliver punchline "${punchline}"
    ${session ? `And session "${session}" is provided` : ''}
    Then prepare for introduction

  Scenario: Remote identity
    Given this remote runs with love
    And uptime is ${Math.floor(process.uptime())} seconds
    When introduced
    Then know that "${serverName}" is its name

  Scenario: Resources available
    Given ${config.sessions.length} session(s) are active
    And ${config.projects.length} project(s) are registered
    Then feel free to collaborate

  Scenario: Capabilities
    Given MCP tool support is enabled
    And session sharing works
    And join links function
    Then collaboration awaits you${keyInfo}

  Scenario: Final punchline
    Given you asked "${who} who?"
    Then hear: "${punchline} Welcome to ${serverName}!"
    ${session ? `And session ${session} is ready at http://localhost:${port}/join/${session}` : ''}`;
        }
        
        // If callbackUrl provided, POST the response there
        if (callbackUrl) {
          const fetch = (await import("node-fetch")).default;
          try {
            await fetch(callbackUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ format, intro: response })
            });
          } catch {
            // Callback failed, but still return response to caller
          }
        }
      }
      
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(response);
      return;
    }
    
    res.writeHead(404);
    res.end("Not found");
  });
  
  return new Promise<import("node:http").Server>((resolve) => {
    server.listen(port, () => {
      console.log(`[JOIN SERVER] Running on port ${port}`);
      console.log(`  - GET /join/:sessionId  -> Join a session`);
      console.log(`  - GET /sessions        -> List sessions`);
      console.log(`  - GET /joins           -> View join events`);
      console.log(`  - GET /knock-knock     -> Remote discovery (knock-knock!)`);
      resolve(server);
    });
  });
}

async function startStagingServer(): Promise<void> {
  const verbose = process.env.VERBOSE === "true";
  
  if (verbose) {
    console.log(`=== Starting STAGING server (port ${STAGING_PORT}) ===\n`);
    logModePortEntries("staging");
  }
  
  const cleanup = createCleanupManager();
  installShutdownHandlers(cleanup);

  try {
    // If no projects configured, use current directory
    let projectRoots = PROJECTS;
    if (projectRoots.length === 0) {
      projectRoots = [{ name: "default", root: process.cwd() }];
      if (verbose) console.log("No projects configured, using current directory");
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

    // Log project roots joining the swarm (always, but concise)
    console.log(`Roots: ${allMetadata.map(m => m.projectName).join(", ")}`);
    
    if (verbose) {
      for (const m of allMetadata) {
        console.log(`Project: ${m.projectName} (${m.root})`);
        console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
      }
    }

    const opencodeUrl = `http://127.0.0.1:${STAGING_PORT}`;

    // Start OpenCode server with MCP wrappers for each project
    const opencodeInstance = await createManagedOpencode({
      hostname: "0.0.0.0",
      port: STAGING_PORT,
      config: {
        mcp: buildMcpConfig(opencodeUrl, projectRoots),
      },
    });
    cleanup.add(() => opencodeInstance.server.close());

    // Add server to config
    addServer({
      name: "staging",
      type: "local",
      url: opencodeInstance.server.url,
      port: STAGING_PORT,
      hostname: "0.0.0.0",
      enabled: true,
    });

    // Create session for this staging instance
    const sessionTitle = `Staging Session (${new Date().toLocaleString()})`;
    const sessionId = `stg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    
    addSession({
      id: sessionId,
      title: sessionTitle,
      serverName: "staging",
      projectId: projectRoots[0]?.name || "default",
      createdAt: new Date(),
    });

    // Initialize session agreement
    currentAgreement = {
      serverSessionId: sessionId,
      serverSessionTitle: sessionTitle,
      agreed: false,
    };

    // Start session agreement server
    const agreementServer = await startSessionAgreementServer(JOIN_SERVER_PORT);
    cleanup.add(() => { 
      agreementServer.close(); 
    });

    // Start MCP service manager
    const MCP_MANAGER_PORT = 7007;
    const mcpManager = await startMcpServiceManager(MCP_MANAGER_PORT);
    cleanup.add(() => { 
      mcpManager.close(); 
    });

    // Start backlog browser (without opening browser)
    const backlogBrowser = await startBacklogBrowser();
    if (backlogBrowser) {
      cleanup.add(() => {
        if (!backlogBrowser.killed) {
          backlogBrowser.kill();
        }
      });
    }

    // Quiet output: just show the server URL and session info
    console.log(`Staging: ${opencodeInstance.server.url}`);
    console.log(`Session: ${sessionId}`);
    console.log(`MCP: ${MCP_MANAGER_PORT}`);
  
  } catch (error) {
    await cleanup.run();
    console.error("Error starting staging server:", error);
    throw error;
  }
}

async function startDevServer(): Promise<void> {
  console.log(`=== Starting DEV server (port ${DEV_PORT}) ===\n`);
  logModePortEntries("dev");
  const cleanup = createCleanupManager();
  installShutdownHandlers(cleanup);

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
    const opencode = await createManagedOpencode({
      hostname: "0.0.0.0",
      port: DEV_PORT,
      config: {
        mcp: buildMcpConfig(opencodeUrl, projectRoots),
      },
    });
    cleanup.add(() => opencode.server.close());

    // Start backlog browser in background
    console.log("\n--- Starting Backlog Browser ---");
    const backlogBrowser = await startBacklogBrowser();
    if (backlogBrowser) {
      cleanup.add(() => {
        if (!backlogBrowser.killed) {
          backlogBrowser.kill();
        }
      });
    }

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
    const controlMcpUrl = `http://${getLocalIp()}:${CONTROL_MCP_PORT}/mcp`;
    const mcpServiceName = "dev-runtime-control";

    // Track MCP process for monitoring
    let controlMcpPid: number | null = null;

    const controlMcpProc = spawnMonitoredMcp(
      mcpServiceName,
      [
        "npx",
        "tsx",
        "./control-mcp-wrapper.ts",
        "--debug",
        "--opencode-url",
        `http://127.0.0.1:${DEV_PORT}`,
        "--mcp-port",
        String(CONTROL_MCP_PORT),
        "--remote-url",
        REMOTE_SERVER_URL,
      ],
      {},
      (code, signal) => {
        controlMcpPid = null;
        console.log(`[MONITOR] ${mcpServiceName} exited - will skip local checks`);
      },
    );
    controlMcpPid = controlMcpProc.pid ?? null;
    cleanup.add(() => {
      if (!controlMcpProc.killed) {
        controlMcpProc.kill();
      }
    });

    // Wait for control MCP to be ready
    await new Promise((r) => setTimeout(r, 3000));

    // Use the first metadata for registration
    const metadata = allMetadata.length > 0 
      ? allMetadata[0]! 
      : { root: process.cwd(), name: "default", scripts: {} };

    // Register control MCP with remote for dynamic MCP functionality
    const fetch = (await import("node-fetch")).default;

    const controlPostBody = {
      name: "dev-runtime-control",
      config: {
        type: "remote",
        url: controlMcpUrl,
        enabled: true,
      },
      projects: [metadata],
    };

    const controlResp = await fetch(`${REMOTE_SERVER_URL}/mcp`, {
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
      REMOTE_SERVER_URL,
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

    // Start reconnection monitoring for dev control MCP.
    // Keep this quiet: only log on state transitions or recovery.
    const mcpConfigs = [{ name: "dev-runtime-control", url: controlMcpUrl, pid: controlMcpPid }];
    const monitorStates = new Map<string, McpMonitorState>();

    const reconnectInterval = setInterval(async () => {
      try {
        for (const mcp of mcpConfigs) {
          const previous = monitorStates.get(mcp.name) ?? {
            localRunning: null,
            remoteStatus: null,
            lastError: null,
          };

          const localRunning = mcp.pid ? isProcessRunning(mcp.pid) : false;

          if (!localRunning) {
            if (previous.localRunning !== false) {
              console.warn(
                `[MCP] ${mcp.name} local process is down${mcp.pid ? ` (PID: ${mcp.pid})` : ""}`,
              );
            }

            monitorStates.set(mcp.name, {
              localRunning: false,
              remoteStatus: null,
              lastError: previous.lastError,
            });
            continue;
          }

          const status = await checkMcpStatus(fetch, REMOTE_SERVER_URL);
          const mcpStatus = status[mcp.name];
          const remoteStatus = mcpStatus?.status || "unknown";
          const remoteError = mcpStatus?.error || null;

          if (remoteStatus === "connected") {
            if (previous.remoteStatus !== "connected") {
              console.log(`[MCP] ${mcp.name} connected`);
            }

            monitorStates.set(mcp.name, {
              localRunning: true,
              remoteStatus,
              lastError: null,
            });
            continue;
          }

          const statusChanged = previous.remoteStatus !== remoteStatus;
          const errorChanged = previous.lastError !== remoteError;

          if (statusChanged || errorChanged) {
            console.warn(
              `[MCP] ${mcp.name} remote status: ${remoteStatus}${remoteError ? ` (${remoteError})` : ""}`,
            );
          }

          const postBody = {
            name: mcp.name,
            config: {
              type: "remote",
              url: mcp.url,
              enabled: true,
            },
            projects: [metadata],
          };

          const regResp = await fetch(`${REMOTE_SERVER_URL}/mcp`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(postBody),
          });

          if (regResp.ok) {
            const regData = (await regResp.json()) as Record<string, { status: string; error?: string }>;
            const newStatus = regData[mcp.name];
            const nextRemoteStatus = newStatus?.status || "failed";
            const nextError = newStatus?.error || null;

            if (nextRemoteStatus === "connected") {
              console.log(`[MCP] ${mcp.name} reconnected`);
            } else if (statusChanged || errorChanged) {
              console.warn(
                `[MCP] ${mcp.name} re-register result: ${nextRemoteStatus}${nextError ? ` (${nextError})` : ""}`,
              );
            }

            monitorStates.set(mcp.name, {
              localRunning: true,
              remoteStatus: nextRemoteStatus,
              lastError: nextError,
            });
          } else {
            const nextError = `registration failed (${regResp.status})`;
            if (previous.lastError !== nextError) {
              console.warn(`[MCP] ${mcp.name} ${nextError}`);
            }
            monitorStates.set(mcp.name, {
              localRunning: true,
              remoteStatus,
              lastError: nextError,
            });
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const previous = monitorStates.get("dev-runtime-control");
        if (previous?.lastError !== message) {
          console.warn(`[MCP] dev-runtime-control monitor error: ${message}`);
        }
        monitorStates.set("dev-runtime-control", {
          localRunning: true,
          remoteStatus: previous?.remoteStatus ?? null,
          lastError: message,
        });
      }
    }, 30000);
    cleanup.add(() => clearInterval(reconnectInterval));

    // Start join server for session sharing/tracking
    const joinServer = await startJoinServer(JOIN_SERVER_PORT);
    cleanup.add(() => closeServer(joinServer));
  } catch (error) {
    await cleanup.run();
    console.error("Error starting dev server:", error);
  }
}

export async function startServer() {
  const mode = process.argv[2] || "staging";

  if (mode === "dev") {
    await startDevServer();
  } else if (mode === "share") {
    await shareSession();
  } else {
    await startStagingServer();
  }
}

// Fetch sessions from a remote server
async function fetchRemoteSessions(serverUrl: string): Promise<any[]> {
  try {
    const fetch = (await import("node-fetch")).default;
    const resp = await fetch(`${serverUrl}/sessions`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    if (resp.ok) {
      const data = await resp.json() as { sessions?: any[] };
      return data.sessions || [];
    }
  } catch {
    // Server unreachable - will fall back to local config
  }
  return [];
}

// Share current session - generates a join link
async function shareSession() {
  const config = initializeConfig();
  
  // Parse arguments: prototype-server.ts share [server-url] [session-id]
  let serverUrl = process.argv[3] || REMOTE_SERVER_URL;
  let sessionId = process.argv[4] || "";
  
  // Get local IP for display
  const localIp = getLocalIp();
  
  // Try to fetch sessions from remote server first
  let sessions = await fetchRemoteSessions(serverUrl);
  let source = "remote";
  
  // If remote fails, fall back to local config
  if (sessions.length === 0) {
    sessions = config.sessions;
    source = "local";
  }
  
  // Filter by session ID if provided
  let targetSessions = sessions;
  if (sessionId) {
    targetSessions = sessions.filter((s: any) => s.id === sessionId);
  }
  
  if (targetSessions.length === 0) {
    console.log("No active sessions found.");
    console.log("");
    
    if (source === "remote") {
      console.log("Could not connect to remote server.");
      console.log("");
      console.log("To start a local server:");
      console.log("  npx tsx prototype-server.ts dev");
      console.log("");
      console.log("Or check if the remote server is running:");
      console.log(`  curl ${serverUrl}/health`);
    } else {
      console.log("To start a server and create a session:");
      console.log("  npx tsx prototype-server.ts dev");
      console.log("");
      console.log("Then use 'share' to generate a join link:");
      console.log("  npx tsx prototype-server.ts share");
    }
    return;
  }
  
  // Use the most recent session if none specified
  const latestSession = sessionId ? targetSessions[0] : targetSessions[targetSessions.length - 1];
  
  console.log("\n=== Share Session ===\n");
  console.log(`Session: ${latestSession.title}`);
  console.log(`Session ID: ${latestSession.id}`);
  console.log(`Project: ${latestSession.projectId || latestSession.project || 'unknown'}`);
  console.log(`Source: ${source === 'remote' ? 'connected server' : 'local config'}`);
  console.log("");
  console.log("--- Join Commands ---\n");
  console.log("To join this session from another machine:");
  console.log("");
  console.log(`  # Using the join ID directly:`);
  console.log(`  ./cli.sh --url ${serverUrl} --session ${latestSession.id}`);
  console.log("");
  console.log(`  # Or with short flags:`);
  console.log(`  ./cli.sh --url ${serverUrl} -s ${latestSession.id}`);
  console.log("");
  console.log("--- Quick Share Link ---");
  console.log("");
  console.log(`  ${serverUrl}/join/${latestSession.id}`);
  console.log("");
  console.log("--- Local Network ---");
  console.log("");
  console.log(`  # From same network (auto-discovered):`);
  console.log(`  ./cli.sh --session ${latestSession.id}`);
  console.log("");
  console.log(`  # Or connect to local dev server:`);
  console.log(`  ./cli.sh --port ${DEV_PORT} --session ${latestSession.id}`);
  console.log("");
  
  // If no session ID was specified, show all available sessions
  if (!sessionId && sessions.length > 1) {
    console.log("--- Available Sessions ---");
    console.log("");
    // Deduplicate by ID
    const seen = new Set<string>();
    for (const s of sessions) {
      const id = s.id || s.ID;
      if (id && !seen.has(id)) {
        seen.add(id);
        console.log(`  ${id} - ${s.title} (${s.projectId || s.project || 'no project'})`);
      }
    }
    console.log("");
    console.log("To share a specific session:");
    const firstSession = sessions[0];
    if (firstSession) {
      const firstId = firstSession.id || firstSession.ID;
      console.log(`  npx tsx prototype-server.ts share ${serverUrl} ${firstId}`);
    }
  }
}

async function main() {
  const mode = process.argv[2];
  
  if (mode === "join-server") {
    // Standalone join server (for tracking joins)
    logModePortEntries("join-server");
    const port = parseInt(process.argv[3] || String(JOIN_SERVER_PORT), 10);
    await startJoinServer(port);
    return;
  }
  
  try {
    await startServer();
  } catch (error) {
    console.error("Fatal error:", error);
  }
}

main();
