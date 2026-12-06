import { createServer, request as httpRequest } from "node:http";
import { createInterface } from "node:readline";
import path from "node:path";
import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";
import { buildPricingResponsePayload } from "../pricing/payload-builder.js";
import { normalizePricingToolRequest } from "../pricing/request.js";
import { PRICING_TOOL_NAME } from "../pricing/types.js";
import { STAGING_PORT, STANDARD_MCP_PORT } from "../port-config.js";

const args = process.argv.slice(2);
const getArg = (flag: string, defaultVal: string) => {
  const idx = args.indexOf(flag);
  const val = idx >= 0 && args[idx + 1] ? args[idx + 1] : defaultVal;
  return val ?? defaultVal;
};
const hasArg = (flag: string) => args.includes(flag);

const DEBUG = hasArg("--debug");
const VERBOSE = process.env.VERBOSE === "true";
const OPENCODE_URL = getArg("--opencode-url", process.env.OPENCODE_URL ?? `http://127.0.0.1:${STAGING_PORT}`);
const MCP_PORT = parseInt(getArg("--mcp-port", process.env.MCP_PORT ?? String(STANDARD_MCP_PORT)), 10);
const MCP_TYPE = getArg("--mcp-type", process.env.MCP_TYPE ?? "standard");

const PROJECT_ROOT = getArg("--project-root", "");
const PROJECT_ROOT_ABS = PROJECT_ROOT ? path.resolve(PROJECT_ROOT) : "";

if (!PROJECT_ROOT_ABS) {
  console.error("[MCP Wrapper] ERROR: --project-root is required");
  process.exit(1);
}

if (!fs.existsSync(PROJECT_ROOT_ABS)) {
  console.error(`[MCP Wrapper] ERROR: Project root does not exist: ${PROJECT_ROOT_ABS}`);
  process.exit(1);
}

interface ProjectMetadata {
  root: string;
  name: string;
  scripts: Record<string, string>;
}

const projectMetadata: ProjectMetadata | null = {
  root: PROJECT_ROOT_ABS,
  name: "", // Can extend with real name if needed
  scripts: {},
};

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number | string | null;
  method: string;
  params?: Record<string, unknown> | null;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

/**
 * Proxy calls to the OpenCode server API
 */
async function proxyToOpencode(path: string, method: string, body?: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, OPENCODE_URL);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    
    if (process.env.OPENCODE_SERVER_PASSWORD) {
      const credentials = Buffer.from(`admin:${process.env.OPENCODE_SERVER_PASSWORD}`).toString("base64");
      headers["Authorization"] = `Basic ${credentials}`;
    }
    
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers,
    };

    const req = httpRequest(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(data);
        }
      });
    });

    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function generateSesameStreetScript(scenario: string): string {
  if (scenario === "count-to-ten") {
    return `FADE IN:

INT. SESAME STREET - DAY

ELMO is sitting on the steps, counting on his fingers.

ELMO
One, two, three, four, five!

COUNT COUNT appears, rubbing his hands excitedly.

COUNT
Ah-ha-ha! Numbers! My favorites!

ELMO
Hi, Count! I'm counting to ten!

COUNT
Splendid! Shall I help?

ELMO
Sure!

They count together, NUMBERS appearing in the air.

ELMO and COUNT
Six, seven, eight, nine... TEN!

The number 10 sparkles and spins.

COUNT
TEN! Ah-ha-ha!

FADE OUT.

THE END`;
  }
  return `FADE IN:

INT. SESAME STREET - DAY

A friendly CHARACTER stands under the ABSTRACT NUMBER.

NARRATOR (V.O.)
Today on Sesame Street, we learned about numbers!

The number transforms into something magical.

FADE OUT.

THE END`;
}

/**
 * Handle JSON-RPC requests with all MCP tools supported
 */
async function handleJsonRpc(req: JsonRpcRequest): Promise<JsonRpcResponse> {
  const { method, id, params } = req;

  const validationError = (message: string): JsonRpcResponse => ({
    jsonrpc: "2.0" as const,
    id,
    error: { code: -32602, message },
  });

  if (method === "initialize") {
    return {
      jsonrpc: "2.0" as const,
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "opencode-mcp-wrapper", version: "1.0.0" },
      },
    };
  }

  if (method === "notifications/initialized") {
    return { jsonrpc: "2.0" as const, id, result: null };
  }

  if (method === "tools/list") {
    const standardTools = [
      { name: "session_list", description: "List all sessions", inputSchema: { type: "object" } },
      { name: "session_create", description: "Create a new session", inputSchema: { type: "object", properties: { title: { type: "string" }, parentID: { type: "string" } } } },
      { name: "session_get", description: "Get session details", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
      { name: "session_prompt", description: "Send a prompt to a session", inputSchema: { type: "object", properties: { sessionId: { type: "string" }, message: { type: "string" } }, required: ["sessionId", "message"] } },
      { name: "bash", description: "Run a shell command", inputSchema: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } },
      { name: "project_list", description: "List all projects", inputSchema: { type: "object" } },
      { name: "config_get", description: "Get config info", inputSchema: { type: "object" } },
      { name: "tools_reload", description: "Reload all loaded modules by clearing require cache and reinitializing tools", inputSchema: { type: "object" } },
      { name: "tools_legend", description: "Get a detailed summary (legend) of all configured tools and usage guidelines", inputSchema: { type: "object" } },
      { name: "tools_navigate", description: "Generate a narrative plan to achieve a goal using available tools, without making code changes", inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
      {
        name: "tv_episode_generate",
        description: "Generate a TV episode script. Hosted by prototype server, callable via MCP bridge.",
        inputSchema: {
          type: "object",
          properties: {
            scenario: { type: "string", description: "Scenario name (e.g., 'count-to-ten')" },
            output_dir: { type: "string", description: "Output directory for script" },
          },
        },
      },
      {
        name: PRICING_TOOL_NAME,
        description: "Return structured pricing payload for multi-host rendering with markdown fallback",
        inputSchema: {
          type: "object",
          properties: {
            preset: { type: "string", enum: ["nano", "large", "balanced"] },
            renderTarget: { type: "string", enum: ["react-card", "web-component", "markdown"] },
            uiTheme: { type: "string", enum: ["host", "light", "dark", "system"] },
            refresh: { type: "boolean" },
            overrides: {
              type: "object",
              additionalProperties: {
                type: "object",
                properties: {
                  tokensPerRequest: { type: "number" },
                  requestsPerDay: { type: "number" },
                },
              },
            },
          },
        },
      },
    ];

    const npmScriptTools = projectMetadata ? Object.entries(projectMetadata.scripts).map(([name, cmd]) => ({
      name: `npm_script_${name}`,
      description: `Run npm script: ${cmd}`,
      inputSchema: { type: "object", properties: { args: { type: "string", description: "Additional arguments" } } },
    })) : [];

    return { jsonrpc: "2.0" as const, id, result: [...standardTools, ...npmScriptTools] };
  }

  if (method === "tools/call") {
    const rawToolName = (params?.name as string) || "";
    const toolName = rawToolName.replace(/^mcp_wrapper_/, "");
    const args = (params?.arguments as Record<string, unknown>) || {};

    try {
      let result: unknown;
      switch (toolName) {
        case "session_list": {
          result = await proxyToOpencode("/session", "GET");
          break;
        }
        case "session_create": {
          if (!args.title && !args.parentID) return validationError("session_create requires 'title' or 'parentID'");
          result = await proxyToOpencode("/session", "POST", { title: args.title, parentID: args.parentID });
          break;
        }
        case "session_get": {
          if (!args.id) return validationError("session_get requires 'id'");
          result = await proxyToOpencode(`/session/${args.id}`, "GET");
          break;
        }
        case "session_prompt": {
          if (!args.sessionId) return validationError("session_prompt requires 'sessionId'");
          if (!args.message) return validationError("session_prompt requires 'message'");
          result = await proxyToOpencode(`/session/${args.sessionId}/message`, "POST", { parts: [{ type: "text", text: args.message }] });
          break;
        }
        case "bash": {
          if (!args.command) return validationError("bash requires 'command'");
          result = await proxyToOpencode("/session/-1/shell", "POST", { command: args.command });
          break;
        }
        case "project_list": {
          result = await proxyToOpencode("/project", "GET");
          break;
        }
        case "config_get": {
          result = await proxyToOpencode("/config", "GET");
          break;
        }
        case "tools_reload": {
          // Implement tools_reload logic here (clear module cache and restart server if needed)
          result = { success: true, message: "Tools reloaded (mock)" };
          break;
        }
        case "tools_legend": {
          // Implement tools_legend logic here (return a detailed legend of tools)
          result = { success: true, message: "Tools legend fetched (mock)" };
          break;
        }
        case "tools_navigate": {
          // Implement tools_navigate logic here (generate narrative plan)
          result = { success: true, message: "Tools navigate generated (mock)" };
          break;
        }
        case PRICING_TOOL_NAME: {
          const normalized = normalizePricingToolRequest(args);
          if (normalized.error || !normalized.request) {
            return validationError(normalized.error ?? `${PRICING_TOOL_NAME} received invalid arguments`);
          }
          result = await buildPricingResponsePayload(normalized.request);
          break;
        }
        case "test/execute_plan": {
          if (!params || typeof params.plan !== "string") return validationError("test/execute_plan requires a 'plan' string parameter");
          // Implement test execute plan logic here
          result = { success: true, message: "Test plan executed (mock)" };
          break;
        }
        case "tv_episode_generate": {
          const scenario = args.scenario as string || "default";
          const outputDir = args.output_dir as string || ".tmp/episode-output/";
          
          // Generate the Sesame Street counting script
          const script = generateSesameStreetScript(scenario);
          
          // Ensure output directory exists
          try {
            const { mkdirSync } = await import("node:fs");
            mkdirSync(outputDir, { recursive: true });
          } catch {
            // Directory may already exist
          }
          
          result = {
            success: true,
            scenario,
            output_dir: outputDir,
            script,
            note: "Script generated by prototype server via MCP bridge",
          };
          break;
        }
        default: {
          return { jsonrpc: "2.0" as const, id, error: { code: -32601, message: `Method not found: ${toolName}` } };
        }
      }
      return { jsonrpc: "2.0" as const, id, result };
    } catch (err) {
      return { jsonrpc: "2.0" as const, id, error: { code: -32603, message: "Internal error", data: String(err) } };
    }
  }

  return { jsonrpc: "2.0" as const, id, error: { code: -32601, message: `Method not found: ${method}` } };
}

let server;

function createServerInstance() {
  return createServer(async (req, res) => {
    if (VERBOSE) {
      console.log(`[MCP Wrapper] ${req.method} ${req.url}`);
    }
    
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
        if (VERBOSE) {
          console.log(`[MCP Wrapper] SSE connection request received`);
        }
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Access-Control-Allow-Origin": "*",
        });

        res.write(`: connected\n\n`);

        const interval = setInterval(() => {
          res.write(`: ping\n\n`);
        }, 25000);

        req.on("close", () => {
          clearInterval(interval);
        });
        return;
      }

      if (req.method === "POST") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
        }

        try {
          const request = JSON.parse(body) as JsonRpcRequest;
          if (VERBOSE) {
            console.log(`[MCP Wrapper] JSON-RPC request: ${request.method}`);
          }
          const response = await handleJsonRpc(request);

          res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
          res.end(JSON.stringify(response));
        } catch (err) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
        }
        return;
      }
    }

    if (url.pathname === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", mcp: "opencode-wrapper" }));
      return;
    }

    res.writeHead(404);
    res.end();
  });
}

if (DEBUG) {
  server = createServerInstance();
  server.listen(MCP_PORT, () => {
    console.log(`MCP wrapper listening on port ${MCP_PORT}`);
    console.log(`Proxying to OpenCode at ${OPENCODE_URL}`);
    console.log(`MCP endpoint: http://localhost:${MCP_PORT}/mcp`);
  });
} else {
  console.log("[MCP Wrapper] Using stdio mode - connect via parent process");

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  rl.on("line", async (line) => {
    try {
      const request = JSON.parse(line);
      const response = await handleJsonRpc(request);
      process.stdout.write(JSON.stringify(response) + "\n");
    } catch (err) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error", data: String(err) } }) + "\n");
    }
  });

  process.stdin.resume();
}
