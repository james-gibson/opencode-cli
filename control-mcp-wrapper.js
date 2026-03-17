import { createServer, request as httpRequest } from "node:http";
import { spawn, ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
const args = process.argv.slice(2);
const getArg = (flag, defaultVal) => {
    const idx = args.indexOf(flag);
    const val = idx >= 0 && args[idx + 1] ? args[idx + 1] : defaultVal;
    return val ?? defaultVal;
};
const hasArg = (flag) => args.includes(flag);
const DEBUG = hasArg("--debug");
const OPENCODE_URL = getArg("--opencode-url", process.env.OPENCODE_URL ?? "http://127.0.0.1:7001");
const MCP_PORT = parseInt(getArg("--mcp-port", process.env.MCP_PORT ?? "7004"), 10);
const REMOTE_URL = getArg("--remote-url", process.env.REMOTE_URL ?? "http://192.168.1.30:7000");
if (DEBUG) {
    console.log(`[Control MCP] Configuration:`);
    console.log(`  - Local OpenCode: ${OPENCODE_URL}`);
    console.log(`  - Remote OpenCode: ${REMOTE_URL}`);
    console.log(`  - Listening on port: ${MCP_PORT}`);
    console.log(`  - DEBUG mode: HTTP enabled`);
}
else {
    console.log(`[Control MCP] Starting in stdio mode (use --debug for HTTP)`);
}
let projectMetadata = null;
if (process.env.PROJECT_METADATA) {
    try {
        projectMetadata = JSON.parse(process.env.PROJECT_METADATA);
    }
    catch {
        console.log("[Control MCP] Failed to parse PROJECT_METADATA");
    }
}
const registeredMcps = new Map();
console.log(`[Control MCP] Starting control MCP server on port ${MCP_PORT}`);
async function proxyToOpencode(path, method, body) {
    return new Promise((resolve, reject) => {
        const url = new URL(path, OPENCODE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                "Content-Type": "application/json",
            },
        };
        const req = httpRequest(options, (res) => {
            let data = "";
            res.on("data", (chunk) => (data += chunk));
            res.on("end", () => {
                try {
                    resolve(JSON.parse(data));
                }
                catch {
                    resolve(data);
                }
            });
        });
        req.on("error", reject);
        if (body)
            req.write(JSON.stringify(body));
        req.end();
    });
}
async function proxyToRemote(path, method, body) {
    return new Promise((resolve, reject) => {
        const url = new URL(path, REMOTE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                "Content-Type": "application/json",
            },
        };
        const req = httpRequest(options, (res) => {
            let data = "";
            res.on("data", (chunk) => (data += chunk));
            res.on("end", () => {
                try {
                    resolve(JSON.parse(data));
                }
                catch {
                    resolve(data);
                }
            });
        });
        req.on("error", reject);
        if (body)
            req.write(JSON.stringify(body));
        req.end();
    });
}
function getAvailableTools() {
    const standardTools = [
        { name: "session_list", description: "List all sessions", inputSchema: { type: "object" } },
        { name: "session_create", description: "Create a new session", inputSchema: { type: "object", properties: { title: { type: "string" }, parentID: { type: "string" } } } },
        { name: "session_get", description: "Get session details", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
        { name: "session_prompt", description: "Send a prompt to a session", inputSchema: { type: "object", properties: { sessionId: { type: "string" }, message: { type: "string" } }, required: ["sessionId", "message"] } },
        { name: "bash", description: "Run a shell command", inputSchema: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } },
        { name: "project_list", description: "List all projects", inputSchema: { type: "object" } },
        { name: "config_get", description: "Get config info", inputSchema: { type: "object" } },
    ];
    const sensitiveTools = [
        { name: "file_read", description: "Read a file", inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } },
        { name: "file_delete", description: "Delete a file", inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } },
    ];
    const npmScriptTools = projectMetadata
        ? Object.entries(projectMetadata.scripts).map(([name, cmd]) => ({
            name: `npm_script_${name}`,
            description: `Run npm script: ${cmd}`,
            inputSchema: { type: "object", properties: { args: { type: "string" } } },
        }))
        : [];
    return { standardTools, sensitiveTools, npmScriptTools };
}
function getFilteredTools(requestedTools) {
    const { standardTools, sensitiveTools, npmScriptTools } = getAvailableTools();
    if (!requestedTools || requestedTools.length === 0) {
        return [...standardTools, ...npmScriptTools];
    }
    const filtered = [];
    for (const tool of requestedTools) {
        if (tool === "session" || tool === "session:*") {
            filtered.push(...standardTools.filter(t => t.name.startsWith("session_")));
        }
        else if (tool === "bash") {
            const t = standardTools.find(t => t.name === "bash");
            if (t)
                filtered.push(t);
        }
        else if (tool === "npm_scripts" || tool === "npm:*") {
            filtered.push(...npmScriptTools);
        }
        else if (tool === "sensitive" || tool === "file:*") {
            filtered.push(...sensitiveTools);
        }
        else if (tool.startsWith("npm_script_")) {
            const t = npmScriptTools.find(t => t.name === tool);
            if (t)
                filtered.push(t);
        }
        else if (tool === "project_list") {
            const t = standardTools.find(t => t.name === "project_list");
            if (t)
                filtered.push(t);
        }
        else if (tool === "config_get") {
            const t = standardTools.find(t => t.name === "config_get");
            if (t)
                filtered.push(t);
        }
    }
    return filtered;
}
async function registerMcpWithRemote(name, url) {
    try {
        const postBody = {
            name,
            config: {
                type: "remote",
                url,
                enabled: true,
            },
            projects: projectMetadata ? [projectMetadata] : [],
        };
        const response = await proxyToRemote("/mcp", "POST", postBody);
        console.log(`[Control MCP] Registered MCP ${name} with remote:`, response);
        return { success: true, remoteUrl: REMOTE_URL };
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error(`[Control MCP] Failed to register MCP ${name}:`, errorMsg);
        let hint = "";
        if (errorMsg.includes("ECONNREFUSED")) {
            hint = "Remote server is not running. Ensure the remote OpenCode server is accessible at " + REMOTE_URL;
        }
        else if (errorMsg.includes("ETIMEDOUT") || errorMsg.includes("timeout")) {
            hint = "Connection timed out. Check network connectivity to " + REMOTE_URL;
        }
        return { success: false, error: errorMsg + (hint ? `. Hint: ${hint}` : ""), remoteUrl: REMOTE_URL };
    }
}
async function checkMcpStatusWithRemote() {
    try {
        const response = await proxyToRemote("/mcp", "GET");
        return { status: response, remoteReachable: true };
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error("[Control MCP] Failed to check MCP status:", errorMsg);
        let hint = "";
        if (errorMsg.includes("ECONNREFUSED")) {
            hint = "Remote server is not running at " + REMOTE_URL;
        }
        else if (errorMsg.includes("ETIMEDOUT")) {
            hint = "Connection timed out - check network to " + REMOTE_URL;
        }
        return {
            status: {},
            error: errorMsg + (hint ? `. ${hint}` : ""),
            remoteReachable: false,
            troubleshooting: "Use the 'diagnostics' tool for full runtime info"
        };
    }
}
async function handleJsonRpc(req) {
    const { method, id, params } = req;
    if (method === "initialize") {
        return {
            jsonrpc: "2.0",
            id,
            result: {
                protocolVersion: "2024-11-05",
                capabilities: { tools: {} },
                serverInfo: { name: "opencode-control-mcp", version: "1.0.0" },
            },
        };
    }
    if (method === "notifications/initialized") {
        return { jsonrpc: "2.0", id, result: null };
    }
    if (method === "tools/list") {
        const controlTools = [
            {
                name: "diagnostics",
                description: "Get runtime diagnostics: server URLs, port numbers, registered MCPs, and connection status. Use this first when debugging issues.",
                inputSchema: { type: "object" },
            },
            {
                name: "tool_list",
                description: "List all available tools with their full definitions (name, description, inputSchema). Read-only - does not modify runtime state.",
                inputSchema: {
                    type: "object",
                    properties: {
                        category: {
                            type: "string",
                            enum: ["all", "standard", "sensitive", "npm_scripts"],
                            description: "Filter by category: all, standard (session/bash), sensitive (file ops), or npm_scripts"
                        },
                    },
                },
            },
            {
                name: "tool_cat",
                description: "Show the full definition of a specific tool including its inputSchema. Useful for understanding what parameters a tool accepts.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string", description: "Tool name to inspect (e.g., 'session_create', 'bash', 'file_read')" },
                    },
                    required: ["name"],
                },
            },
            {
                name: "tool_preview",
                description: "Preview which tools would be included for a given filter WITHOUT creating anything. Non-destructive - just shows the resulting tool list.",
                inputSchema: {
                    type: "object",
                    properties: {
                        tools: {
                            type: "array",
                            items: { type: "string" },
                            description: "Tool categories to include: 'session', 'bash', 'npm_scripts', 'sensitive', or specific 'npm_script_<name>'"
                        },
                    },
                    required: ["tools"],
                },
            },
            {
                name: "mcp_list",
                description: "List all dynamically registered MCPs on this runtime. Shows which MCPs have been created via mcp_create.",
                inputSchema: { type: "object" },
            },
            {
                name: "mcp_create",
                description: "Create and register a new MCP with specific tools. The remote can use this to request only the tools it needs, reducing token context.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string", description: "Unique name for this MCP (e.g., 'minimal-tools', 'read-only')" },
                        tools: {
                            type: "array",
                            items: { type: "string" },
                            description: "Tools to include. Options: 'session' (all session ops), 'bash', 'npm_scripts', 'sensitive' (file ops), or specific 'npm_script_<name>'. Example: ['session', 'bash']"
                        },
                    },
                    required: ["name"],
                },
            },
            {
                name: "mcp_delete",
                description: "Unregister and stop a dynamically created MCP. The default MCPs (local-runtime, local-runtime-sensitive, local-runtime-control) cannot be deleted.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string", description: "Name of the MCP to delete" },
                    },
                    required: ["name"],
                },
            },
            {
                name: "mcp_status",
                description: "Check connection status of all MCPs as seen by the remote server. Returns 'connected', 'failed', or 'unknown' for each MCP name.",
                inputSchema: { type: "object" },
            },
            {
                name: "mcp_reconnect",
                description: "Force re-register all dynamically created MCPs with the remote. Use this if the remote dropped the connection. Check status with mcp_status afterwards.",
                inputSchema: { type: "object" },
            },
            {
                name: "session_create",
                description: "Create a new session on the remote server. Sessions are independent execution contexts.",
                inputSchema: {
                    type: "object",
                    properties: {
                        title: { type: "string", description: "Session title (e.g., 'Feature: login')" },
                        parentID: { type: "string", description: "Optional parent session ID for hierarchy" },
                    },
                },
            },
            {
                name: "session_list",
                description: "List all sessions on the remote server. Shows session IDs, titles, and hierarchy.",
                inputSchema: { type: "object" },
            },
            {
                name: "bash",
                description: "Run a shell command on the local machine via the OpenCode server. Commands run in the project directory.",
                inputSchema: {
                    type: "object",
                    properties: {
                        command: { type: "string", description: "Shell command to execute (e.g., 'npm run build', 'git status')" },
                    },
                    required: ["command"],
                },
            },
        ];
        return { jsonrpc: "2.0", id, result: { tools: controlTools } };
    }
    if (method === "tools/call") {
        const rawToolName = params?.name;
        const toolName = rawToolName.replace(/^control_mcp_/, "");
        const args = params?.arguments || {};
        const validationError = (message) => ({
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message },
        });
        try {
            let result;
            switch (toolName) {
                case "diagnostics": {
                    const localIp = await getLocalIp();
                    const remoteStatus = await checkMcpStatusWithRemote();
                    const registeredList = Array.from(registeredMcps.entries()).map(([name, mcp]) => ({
                        name,
                        url: mcp.url,
                        type: mcp.type,
                        tools: mcp.tools,
                    }));
                    result = {
                        runtime: {
                            localIp,
                            opencodeUrl: OPENCODE_URL,
                            remoteUrl: REMOTE_URL,
                            controlMcpPort: MCP_PORT,
                        },
                        defaultMcps: [
                            { name: "local-runtime", url: `http://${localIp}:7002`, expectedTools: "session, bash, npm_scripts" },
                            { name: "local-runtime-sensitive", url: `http://${localIp}:7003`, expectedTools: "file_read, bash, file_delete" },
                            { name: "local-runtime-control", url: `http://${localIp}:7004`, expectedTools: "mcp_*, session_*, bash" },
                        ],
                        dynamicMcps: registeredList,
                        remoteStatus,
                        project: projectMetadata ? { name: projectMetadata.name, scripts: Object.keys(projectMetadata.scripts) } : null,
                        troubleshooting: [
                            "If MCP shows 'failed', try calling mcp_reconnect",
                            "Use mcp_status to check current connection state",
                            "Check that the local server is running: curl http://localhost:7001/health",
                            "Default MCPs cannot be deleted; only dynamic MCPs created via mcp_create",
                        ],
                    };
                    break;
                }
                case "tool_list": {
                    const category = args.category || "all";
                    const { standardTools, sensitiveTools, npmScriptTools } = getAvailableTools();
                    let tools = [];
                    let categoryInfo = "";
                    switch (category) {
                        case "standard":
                            tools = standardTools;
                            categoryInfo = "Standard tools: session operations, bash, project listing";
                            break;
                        case "sensitive":
                            tools = sensitiveTools;
                            categoryInfo = "Sensitive tools: file operations (read, delete)";
                            break;
                        case "npm_scripts":
                            tools = npmScriptTools;
                            categoryInfo = `NPM scripts from ${projectMetadata?.name || "project"}`;
                            break;
                        case "all":
                        default:
                            tools = [...standardTools, ...sensitiveTools, ...npmScriptTools];
                            categoryInfo = "All available tools";
                    }
                    result = {
                        category,
                        categoryInfo,
                        count: tools.length,
                        tools,
                    };
                    break;
                }
                case "tool_cat": {
                    const toolName = args.name;
                    const { standardTools, sensitiveTools, npmScriptTools } = getAvailableTools();
                    const allTools = [...standardTools, ...sensitiveTools, ...npmScriptTools];
                    const tool = allTools.find(t => t.name === toolName);
                    if (!tool) {
                        result = {
                            error: `Tool '${toolName}' not found`,
                            availableTools: allTools.map(t => t.name),
                            hint: "Use tool_list to see all available tools",
                        };
                    }
                    else {
                        result = {
                            name: tool.name,
                            description: tool.description,
                            inputSchema: tool.inputSchema,
                            mcpEndpoint: toolName.startsWith("file_") || toolName === "file_delete"
                                ? "local-runtime-sensitive (port 7003)"
                                : "local-runtime (port 7002)",
                            note: "This shows the tool's full definition - no changes were made",
                        };
                    }
                    break;
                }
                case "tool_preview": {
                    const requestedTools = args.tools;
                    if (!requestedTools || requestedTools.length === 0) {
                        result = { error: "No tools specified. Provide a tools array." };
                        break;
                    }
                    const filteredTools = getFilteredTools(requestedTools);
                    const toolNames = filteredTools.map(t => t.name);
                    result = {
                        requested: requestedTools,
                        preview: true,
                        note: "This is a preview - no MCP was created or modified",
                        toolCount: filteredTools.length,
                        tools: filteredTools,
                        endpointRecommendation: {
                            hasSensitive: filteredTools.some(t => t.name.startsWith("file_")),
                            recommendedMcp: filteredTools.some(t => t.name.startsWith("file_"))
                                ? "local-runtime-sensitive (port 7003)"
                                : "local-runtime (port 7002)",
                            explanation: "Use the recommended MCP endpoint to access these tools",
                        },
                    };
                    break;
                }
                case "mcp_list": {
                    const list = Array.from(registeredMcps.entries()).map(([name, mcp]) => ({
                        name,
                        url: mcp.url,
                        type: mcp.type,
                        tools: mcp.tools,
                        enabled: mcp.enabled,
                    }));
                    result = { mcps: list };
                    break;
                }
                case "mcp_create": {
                    const mcpName = args.name;
                    const requestedTools = args.tools;
                    if (!mcpName) {
                        result = { success: false, error: "mcp_create requires 'name'" };
                        break;
                    }
                    if (registeredMcps.has(mcpName)) {
                        result = {
                            success: false,
                            error: `MCP ${mcpName} already exists. Use mcp_delete first or choose a different name.`
                        };
                        break;
                    }
                    const filteredTools = getFilteredTools(requestedTools);
                    const localIp = await getLocalIp();
                    // Store the tool preferences - in a full implementation, this would spawn a filtered MCP server
                    // For now, this tracks what tools the remote wants access to
                    const mcpReg = {
                        name: mcpName,
                        url: `http://${localIp}:7002`, // Uses existing standard MCP
                        type: "custom",
                        tools: filteredTools.map(t => t.name),
                        enabled: true,
                    };
                    registeredMcps.set(mcpName, mcpReg);
                    // Return info about available tools (the actual tool access is via existing MCPs)
                    result = {
                        success: true,
                        message: `Tool preference '${mcpName}' recorded. Use standard MCPs (local-runtime:7002, local-runtime-sensitive:7003) for actual tool calls.`,
                        preference: {
                            name: mcpName,
                            requestedTools: requestedTools || ["all"],
                            availableTools: filteredTools.map(t => t.name),
                        },
                        availableMcpEndpoints: [
                            { name: "local-runtime", url: `http://${localIp}:7002`, tools: "session, bash, npm_scripts" },
                            { name: "local-runtime-sensitive", url: `http://${localIp}:7003`, tools: "file_read, file_delete" },
                        ],
                        tip: "The remote can route requests to different MCPs based on the tool sensitivity needed"
                    };
                    break;
                }
                case "mcp_delete": {
                    const mcpName = args.name;
                    if (!mcpName) {
                        result = { success: false, error: "mcp_delete requires 'name'" };
                        break;
                    }
                    const mcp = registeredMcps.get(mcpName);
                    if (!mcp) {
                        result = { success: false, error: `MCP ${mcpName} not found` };
                        break;
                    }
                    if (mcp.process) {
                        mcp.process.kill();
                    }
                    registeredMcps.delete(mcpName);
                    result = { success: true, message: `MCP ${mcpName} deleted` };
                    break;
                }
                case "mcp_status": {
                    const status = await checkMcpStatusWithRemote();
                    result = { status };
                    break;
                }
                case "mcp_reconnect": {
                    const results = [];
                    for (const [name, mcp] of registeredMcps) {
                        const regResult = await registerMcpWithRemote(name, mcp.url);
                        results.push({ name, success: regResult.success, ...(regResult.error && { error: regResult.error }) });
                    }
                    result = { results };
                    break;
                }
                case "session_create": {
                    const data = await proxyToRemote("/session", "POST", { title: args.title, parentID: args.parentID });
                    result = data;
                    break;
                }
                case "session_list": {
                    const data = await proxyToRemote("/session", "GET");
                    result = data;
                    break;
                }
                case "bash": {
                    const data = await proxyToOpencode("/session/-1/shell", "POST", { command: args.command });
                    result = data;
                    break;
                }
                default:
                    return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${toolName}` } };
            }
            return { jsonrpc: "2.0", id, result };
        }
        catch (err) {
            return { jsonrpc: "2.0", id, error: { code: -32603, message: "Internal error", data: String(err) } };
        }
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}
function getLocalIp() {
    return new Promise((resolve) => {
        const interfaces = require("os").networkInterfaces();
        for (const name of Object.keys(interfaces)) {
            for (const net of interfaces[name] ?? []) {
                if (net.family === "IPv4" && !net.internal) {
                    resolve(net.address);
                    return;
                }
            }
        }
        resolve("127.0.0.1");
    });
}
const server = createServer(async (req, res) => {
    console.log(`[Control MCP] ${req.method} ${req.url}`);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }
    const url = new URL(req.url || "/", `http://localhost:${MCP_PORT}`);
    if (url.pathname === "/" || url.pathname === "/mcp" || url.pathname === "/jsonrpc") {
        if (req.method === "GET") {
            res.writeHead(200, {
                "Content-Type": "text/event-stream",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Access-Control-Allow-Origin": "*",
            });
            res.write(`: connected\n\n`);
            const interval = setInterval(() => res.write(`: ping\n\n`), 25000);
            req.on("close", () => clearInterval(interval));
            return;
        }
        if (req.method === "POST") {
            let body = "";
            for await (const chunk of req)
                body += chunk;
            try {
                const request = JSON.parse(body);
                console.log(`[Control MCP] JSON-RPC request:`, request.method);
                const response = await handleJsonRpc(request);
                res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
                res.end(JSON.stringify(response));
            }
            catch {
                res.writeHead(400, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
            }
            return;
        }
    }
    if (url.pathname === "/health" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok", mcp: "control", registeredMcps: registeredMcps.size }));
        return;
    }
    res.writeHead(404);
    res.end();
});
if (DEBUG) {
    server.listen(MCP_PORT, () => {
        console.log(`Control MCP listening on port ${MCP_PORT}`);
        console.log(`Control endpoint: http://localhost:${MCP_PORT}/mcp`);
    });
}
else {
    console.log(`[Control MCP] Using stdio mode - connect via parent process`);
    const rl = createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: false,
    });
    rl.on("line", async (line) => {
        try {
            const request = JSON.parse(line);
            const response = await handleJsonRpc(request);
            process.stdout.write(JSON.stringify(response) + "\n");
        }
        catch (err) {
            process.stdout.write(JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32700, message: "Parse error", data: String(err) },
            }) + "\n");
        }
    });
    process.stdin.resume();
}
//# sourceMappingURL=control-mcp-wrapper.js.map