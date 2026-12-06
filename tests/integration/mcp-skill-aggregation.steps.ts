import { Given, When, Then, Before, After } from "@cucumber/cucumber";
import { spawn } from "child_process";
import { request as httpRequest } from "http";
import { fileURLToPath } from "url";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, "../..");
const STAGING_PORT = 7001;

interface World {
  mcpResponses: {
    [key: string]: any[];
  };
  aggregatedSkills: string[];
  error: string | null;
}

const world: World = {
  mcpResponses: {},
  aggregatedSkills: [],
  error: null,
};

const mockServers: { process: ReturnType<typeof spawn>; port: number }[] = [];

Before(async () => {
  world.mcpResponses = {};
  world.aggregatedSkills = [];
  world.error = null;
});

// Clean up mock servers after tests
After(async () => {
  for (const server of mockServers) {
    server.process.kill();
  }
  mockServers.length = 0;
});

function queryMcpTools(port: number): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "localhost",
        port,
        path: "/mcp",
        method: "POST",
        headers: { "Content-Type": "application/json" },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed.result?.tools || []);
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on("error", reject);
    req.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      })
    );
    req.end();
  });
}

function startMockMcpServer(
  skillSet: { name: string; description: string }[],
  port: number
): Promise<{ process: ReturnType<typeof spawn>; port: number }> {
  return new Promise((resolve, reject) => {
    const script = `
const http = require('http');
const tools = ${JSON.stringify(skillSet)};
const port = ${port};

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  
  const url = new URL(req.url || '/', 'http://localhost:' + port);
  
  if (url.pathname === '/mcp' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const req = JSON.parse(body);
        let response;
        
        if (req.method === 'initialize') {
          response = {
            jsonrpc: '2.0',
            id: req.id,
            result: {
              protocolVersion: '2024-11-05',
              capabilities: { tools: {} },
              serverInfo: { name: 'mock-mcp-' + port, version: '1.0.0' }
            }
          };
        } else if (req.method === 'tools/list') {
          response = {
            jsonrpc: '2.0',
            id: req.id,
            result: { tools: tools }
          };
        } else {
          response = {
            jsonrpc: '2.0',
            id: req.id,
            error: { code: -32601, message: 'Method not found' }
          };
        }
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(response));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
      }
    });
    return;
  }
  
  res.writeHead(404);
  res.end();
});

server.listen(port, () => {
  console.log('[MockMCP-' + port + '] Running');
});

process.on('SIGTERM', () => { server.close(); process.exit(0); });
`;

    const proc = spawn("node", ["-e", script], {
      stdio: ["pipe", "pipe", "pipe"],
      detached: false,
    });

    proc.on("error", reject);

    setTimeout(() => {
      resolve({ process: proc, port });
    }, 500);
  });
}

function aggregateSkills(...skillSets: { name: string }[][]): string[] {
  const seen = new Set<string>();
  const aggregated: string[] = [];
  for (const tools of skillSets) {
    for (const tool of tools) {
      if (!seen.has(tool.name)) {
        seen.add(tool.name);
        aggregated.push(tool.name);
      }
    }
  }
  return aggregated.sort();
}

// ═══════════════════════════════════════════════════════════════════════════
// Step Definitions
// ═══════════════════════════════════════════════════════════════════════════

Given("the prototype server is running", async function () {
  try {
    const resp = await fetch(`http://localhost:${STAGING_PORT}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!resp.ok && resp.status !== 401) {
      throw new Error(`Server returned ${resp.status}`);
    }
  } catch (err) {
    throw new Error(
      `Prototype server not running. Start with: npm run server:staging`
    );
  }
});

Given("a second MCP client with Set C skills is connected", async function () {
  const SET_C = [
    { name: "skill-c1", description: "Skill C1" },
    { name: "skill-c2", description: "Skill C2" },
    { name: "remote-task", description: "Remote task" },
  ];

  const server = await startMockMcpServer(SET_C, 7200);
  mockServers.push(server);
  world.mcpResponses["C"] = SET_C;
});

Given("an unconnected MCP client with Set A skills joins", async function () {
  const SET_A = [
    { name: "skill-a1", description: "Skill A1" },
    { name: "skill-a2", description: "Skill A2" },
    { name: "client-a-info", description: "Client A info" },
  ];

  const server = await startMockMcpServer(SET_A, 7201);
  mockServers.push(server);
  world.mcpResponses["A"] = SET_A;
});

Given("multiple MCP clients with overlapping skill names", async function () {
  const SET_A = [
    { name: "shared-skill", description: "Shared A" },
    { name: "unique-a", description: "Unique A" },
  ];
  const SET_B = [
    { name: "shared-skill", description: "Shared B" },
    { name: "unique-b", description: "Unique B" },
  ];

  const serverA = await startMockMcpServer(SET_A, 7202);
  const serverB = await startMockMcpServer(SET_B, 7203);
  mockServers.push(serverA, serverB);
  world.mcpResponses["A"] = SET_A;
  world.mcpResponses["B"] = SET_B;
});

When("I query the aggregated skills", async function () {
  // Aggregate all known skill sets
  const allSkills = Object.values(world.mcpResponses);
  world.aggregatedSkills = aggregateSkills(
    ...allSkills.map((s) => s as { name: string }[])
  );
});

Then("I should see Set B skills from the prototype server", function () {
  const expectedB = [
    "session_list",
    "session_create",
    "bash",
    "project_list",
    "tv_episode_generate",
  ];

  for (const skill of expectedB) {
    if (!world.aggregatedSkills.includes(skill)) {
      throw new Error(`Expected Set B skill '${skill}' not found in aggregated skills`);
    }
  }
});

Then("I should see Set C skills from the second client", function () {
  const expectedC = ["skill-c1", "skill-c2", "remote-task"];

  for (const skill of expectedC) {
    if (!world.aggregatedSkills.includes(skill)) {
      throw new Error(`Expected Set C skill '${skill}' not found in aggregated skills`);
    }
  }
});

Then("I should NOT see Set A skills {string}", function (skills: string) {
  const expectedA = skills.split(",").map((s) => s.trim());

  for (const skill of expectedA) {
    if (world.aggregatedSkills.includes(skill)) {
      throw new Error(
        `Set A skill '${skill}' should NOT be in aggregated skills yet`
      );
    }
  }
});

Then("I should NOT see Set A skills", function () {
  const expectedA = ["skill-a1", "skill-a2", "client-a-info"];

  for (const skill of expectedA) {
    if (world.aggregatedSkills.includes(skill)) {
      throw new Error(
        `Set A skill '${skill}' should NOT be in aggregated skills yet`
      );
    }
  }
});

Then("I should see Set A skills from the unconnected client", function () {
  const expectedA = ["skill-a1", "skill-a2", "client-a-info"];

  for (const skill of expectedA) {
    if (!world.aggregatedSkills.includes(skill)) {
      throw new Error(
        `Expected Set A skill '${skill}' not found in aggregated skills`
      );
    }
  }
});

Then("each skill name should appear only once", function () {
  const unique = new Set(world.aggregatedSkills);

  if (unique.size !== world.aggregatedSkills.length) {
    throw new Error(
      `Found duplicates: expected ${unique.size} unique skills, got ${world.aggregatedSkills.length}`
    );
  }

  if (!world.aggregatedSkills.includes("shared-skill")) {
    throw new Error("shared-skill should be present");
  }

  if (world.aggregatedSkills.filter((s) => s === "shared-skill").length !== 1) {
    throw new Error("shared-skill should appear exactly once");
  }
});
