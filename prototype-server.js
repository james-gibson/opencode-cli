import { createOpencode, createOpencodeClient } from "@opencode-ai/sdk";
import os from "node:os";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getConfig, addProject, addServer, addSession, addMcp, getMcps, initializeConfig, } from "./src/config-manager.js";
// Helper to spawn monitored MCP process
function spawnMonitoredMcp(name, command, options = {}, onExit) {
    const cmd = command[0];
    const args = command.slice(1);
    if (!cmd) {
        throw new Error(`No command specified for MCP service '${name}'`);
    }
    const proc = spawn(cmd, args, {
        stdio: "inherit",
        ...options,
    });
    proc.on('exit', (code, signal) => {
        const reason = signal ? `signal: ${signal}` : `code: ${code}`;
        console.log(`\n[MONITOR] MCP service '${name}' terminated (${reason})`);
        onExit?.(code, signal);
    });
    proc.on('error', (err) => {
        console.log(`\n[MONITOR] MCP service '${name}' error: ${err.message}`);
    });
    console.log(`[MONITOR] MCP service '${name}' started (PID: ${proc.pid})`);
    return proc;
}
// Check if a local MCP process is still running by PID
function isProcessRunning(pid) {
    try {
        process.kill(pid, 0);
        return true;
    }
    catch {
        return false;
    }
}
// Spawn backlog browser in background (uses next available port if in use)
function startBacklogBrowser() {
    const startPort = 6420;
    
    const tryPort = (port, net) => {
        return new Promise((resolve) => {
            const server = net.createServer();
            server.once('error', () => resolve(false));
            server.once('listening', () => {
                server.close();
                resolve(true);
            });
            server.listen(port);
        });
    };
    
    return (async () => {
        const net = await import('node:net');
        for (let port = startPort; port < startPort + 10; port++) {
            try {
                const available = await tryPort(port, net);
                const proc = spawn("npx", ["backlog", "browser", "--port", String(port)], {
                    stdio: "inherit",
                    detached: false,
                });
                console.log(`[BACKLOG] Browser started on port ${port} (PID: ${proc.pid})`);
                return proc;
            }
            catch (err) {
                console.log(`[BACKLOG] Failed to start on port ${port}: ${err.message}`);
            }
        }
        console.log(`[BACKLOG] Could not find available port`);
        return null;
    })();
}
// Health check for local MCP HTTP server
async function checkLocalMcpHealth(url) {
    try {
        const fetchModule = await import("node-fetch");
        const fetch = fetchModule.default;
        const resp = await fetch(`${url}/health`, { method: 'GET' });
        return resp.ok;
    }
    catch {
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
async function getCurrentBranch(projectRoot) {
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
async function getWorktrees(projectRoot) {
    return new Promise((resolve) => {
        const proc = spawn("git", ["worktree", "list", "--porcelain"], {
            cwd: projectRoot,
            shell: true,
        });
        let output = "";
        proc.stdout.on("data", (data) => (output += data));
        proc.on("close", () => {
            const worktrees = [];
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
async function createRemoteSession(fetch, remoteUrl, title, parentId) {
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
async function checkMcpStatus(fetch, remoteUrl) {
    try {
        const resp = await fetch(`${remoteUrl}/mcp`);
        if (resp.ok) {
            const data = (await resp.json());
            return data;
        }
    }
    catch {
        // nop
    }
    return {};
}
async function registerMcp(fetch, remoteUrl, name, url, projectMetadata) {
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
        const data = (await resp.json());
        if (data) {
            return data[name] || { status: "unknown" };
        }
    }
    return { status: "failed", error: "Registration request failed" };
}
async function scanProjectMetadata(projectRoot) {
    const packageJsonPath = join(projectRoot, "package.json");
    try {
        const content = await readFile(packageJsonPath, "utf-8");
        const pkg = JSON.parse(content);
        if (typeof pkg === 'object' && pkg !== null) {
            const p = pkg;
            return {
                root: projectRoot,
                name: p.name || "unnamed",
                scripts: p.scripts || {},
            };
        }
    }
    catch {
        // ignored
    }
    return {
        root: projectRoot,
        name: "unknown",
        scripts: {},
    };
}
const STAGING_PORT = 7001;
const DEV_PORT = 7015;
// Load projects from config
const config = initializeConfig();
const PROJECTS = config.projects.map((p) => ({ name: p.name, root: p.root }));
function buildMcpConfig(opencodeUrl, projects) {
    const mcpConfig = {};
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
const JOIN_EVENTS = [];
async function startJoinServer(port = 7000) {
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
            const joinEvent = {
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
            }
            else {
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
        if (url.pathname === "/health") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ status: "ok", service: "opencode-prototype" }));
            return;
        }
        res.writeHead(404);
        res.end("Not found");
    });
    return new Promise((resolve) => {
        server.listen(port, () => {
            console.log(`[JOIN SERVER] Running on port ${port}`);
            console.log(`  - GET /join/:sessionId  -> Join a session`);
            console.log(`  - GET /sessions        -> List sessions`);
            console.log(`  - GET /joins           -> View join events`);
            resolve();
        });
    });
}
async function startStagingServer() {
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
        const allMetadata = await Promise.all(projectRoots.map(async (proj) => {
            const metadata = await scanProjectMetadata(proj.root);
            // Update config with scanned metadata
            addProject({ name: proj.name, root: proj.root, scripts: metadata.scripts });
            return { ...metadata, projectName: proj.name, projectRoot: proj.root };
        }));
        for (const m of allMetadata) {
            console.log(`Project: ${m.projectName} (${m.root})`);
            console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
        }
        // Start backlog browser in background
        console.log("\n--- Starting Backlog Browser ---");
        startBacklogBrowser();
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
        console.log(`MCP wrappers started for ${projectRoots.length} project(s) via stdio`);
        for (const m of allMetadata) {
            console.log(`Project: ${m.projectName} (${m.root})`);
            console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
        }
        // Keep process running
        process.on("SIGINT", () => {
            console.log("\nShutting down...");
            process.exit(0);
        });
    }
    catch (error) {
        console.error("Error starting staging server:", error);
    }
}
async function startDevServer() {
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
        const allMetadata = await Promise.all(projectRoots.map(async (proj) => {
            const metadata = await scanProjectMetadata(proj.root);
            // Update config with scanned metadata
            addProject({ name: proj.name, root: proj.root, scripts: metadata.scripts });
            return { ...metadata, projectName: proj.name, projectRoot: proj.root };
        }));
        for (const m of allMetadata) {
            console.log(`Project: ${m.projectName} (${m.root})`);
            console.log(`  Scripts: ${Object.keys(m.scripts).join(", ")}`);
        }
        // Start backlog browser in background
        console.log("\n--- Starting Backlog Browser ---");
        startBacklogBrowser();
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
        console.log(`MCP wrappers started for ${projectRoots.length} project(s) via stdio`);
        // Spawn control MCP separately with HTTP (--debug) for remote registration
        const controlMcpUrl = `http://${getLocalIp()}:${DEV_PORT + 3}/mcp`;
        const mcpServiceName = "dev-runtime-control";
        // Track MCP process for monitoring
        let controlMcpPid = null;
        const controlMcpProc = spawnMonitoredMcp(mcpServiceName, [
            "npx",
            "tsx",
            "./control-mcp-wrapper.ts",
            "--debug",
            "--opencode-url",
            `http://127.0.0.1:${DEV_PORT}`,
            "--mcp-port",
            String(DEV_PORT + 3),
            "--remote-url",
            "http://192.168.1.30:7000",
        ], {}, (code, signal) => {
            controlMcpPid = null;
            console.log(`[MONITOR] ${mcpServiceName} exited - will skip local checks`);
        });
        controlMcpPid = controlMcpProc.pid ?? null;
        // Wait for control MCP to be ready
        await new Promise((r) => setTimeout(r, 3000));
        // Use the first metadata for registration
        const metadata = allMetadata.length > 0
            ? allMetadata[0]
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
        const controlResp = await fetch("http://192.168.1.30:7000/mcp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(controlPostBody),
        });
        if (controlResp.ok) {
            const controlData = (await controlResp.json());
            const controlStatus = controlData["dev-runtime-control"];
            if (controlStatus?.status === "connected") {
                console.log("✓ Dev Control MCP registered and connected");
                console.log(`  - Service: dev-runtime-control`);
                console.log(`  - URL: ${controlMcpUrl}`);
            }
            else if (controlStatus?.status === "failed") {
                console.log("⚠ Dev Control MCP registration dropped");
                console.log(`  - Reason: ${controlStatus.error || "Unknown error"}`);
            }
            else {
                console.log("⚠ Dev Control MCP status unknown");
            }
        }
        else {
            console.log("⚠ Dev Control MCP registration failed");
        }
        console.log(`\nProject: ${metadata.name}`);
        console.log(`NPM scripts: ${Object.keys(metadata.scripts).join(", ")}`);
        // Create sessions on remote for current branch
        console.log("\n--- Creating remote sessions ---");
        const currentBranch = await getCurrentBranch(metadata.root);
        console.log(`Current branch: ${currentBranch}`);
        const mainSession = await createRemoteSession(fetch, "http://192.168.1.30:7000", `Project: ${metadata.name} (${currentBranch}) [DEV]`);
        if (mainSession && typeof mainSession.id === "string") {
            console.log(`[32m[1m[39m[22m[49m[90m[22m✓ Created dev session: ${mainSession.id}[39m[22m`);
            // Add session to config
            addSession({
                id: mainSession.id,
                title: `Project: ${metadata.name} (${currentBranch}) [DEV]`,
                serverName: "dev",
                projectId: metadata.name,
                createdAt: new Date(),
            });
        }
        // Start reconnection monitoring for dev control MCP
        console.log("\n--- Starting reconnection monitor ---");
        console.log("Monitoring DEV MCP connections every 30 seconds...");
        const mcpConfigs = [{ name: "dev-runtime-control", url: controlMcpUrl, pid: controlMcpPid }];
        const reconnectInterval = setInterval(async () => {
            try {
                for (const mcp of mcpConfigs) {
                    // First check if local process is still running
                    const localRunning = mcp.pid ? isProcessRunning(mcp.pid) : false;
                    if (!localRunning) {
                        console.log(`[Monitor] ${mcp.name} local process ${mcp.pid ? `(PID: ${mcp.pid})` : ''} is NOT running - skipping remote check`);
                        continue;
                    }
                    // Local process is running, check remote status
                    const status = await checkMcpStatus(fetch, "http://192.168.1.30:7000");
                    const mcpStatus = status[mcp.name];
                    if (!mcpStatus || mcpStatus.status !== "connected") {
                        console.log(`[Reconnect] ${mcp.name} is ${mcpStatus?.status || "unknown"} - attempting re-registration...`);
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
                            const regData = (await regResp.json());
                            const newStatus = regData[mcp.name];
                            if (newStatus?.status === "connected") {
                                console.log(`[Reconnect] ✓ ${mcp.name} re-registered successfully`);
                            }
                            else {
                                console.log(`[Reconnect] ⚠ ${mcp.name} re-registration status: ${newStatus?.status || "failed"}`);
                            }
                        }
                    }
                }
            }
            catch (error) {
                console.log("Error with MCP re-registration:", error);
            }
        }, 30000);
        // Start join server for session sharing/tracking
        const JOIN_SERVER_PORT = 7006;
        await startJoinServer(JOIN_SERVER_PORT);
        // Keep process running
        process.on("SIGINT", () => {
            console.log("\nShutting down...");
            clearInterval(reconnectInterval);
            process.exit(0);
        });
    }
    catch (error) {
        console.error("Error starting dev server:", error);
    }
}
export async function startServer() {
    const mode = process.argv[2] || "staging";
    if (mode === "dev") {
        await startDevServer();
    }
    else if (mode === "share") {
        await shareSession();
    }
    else {
        await startStagingServer();
    }
}
// Fetch sessions from a remote server
async function fetchRemoteSessions(serverUrl) {
    try {
        const fetch = (await import("node-fetch")).default;
        const resp = await fetch(`${serverUrl}/sessions`, {
            method: "GET",
            headers: { "Content-Type": "application/json" },
        });
        if (resp.ok) {
            const data = await resp.json();
            return data.sessions || [];
        }
    }
    catch {
        // Server unreachable - will fall back to local config
    }
    return [];
}
// Share current session - generates a join link
async function shareSession() {
    const config = initializeConfig();
    // Parse arguments: prototype-server.ts share [server-url] [session-id]
    let serverUrl = process.argv[3] || "http://192.168.1.30:7000";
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
        targetSessions = sessions.filter((s) => s.id === sessionId);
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
        }
        else {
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
    console.log(`  ./cli.sh --port 7005 --session ${latestSession.id}`);
    console.log("");
    // If no session ID was specified, show all available sessions
    if (!sessionId && sessions.length > 1) {
        console.log("--- Available Sessions ---");
        console.log("");
        // Deduplicate by ID
        const seen = new Set();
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
        const port = parseInt(process.argv[3] || "7000", 10);
        await startJoinServer(port);
        return;
    }
    try {
        await startServer();
    }
    catch (error) {
        console.error("Fatal error:", error);
    }
}
main();
//# sourceMappingURL=prototype-server.js.map