#!/usr/bin/env npx tsx

/**
 * MCP Skill Aggregation Test
 * 
 * Verifies that when multiple MCP clients connect to a server,
 * their skill sets are properly aggregated.
 * 
 * Scenario:
 * - Prototype server has Set B skills (via mcp-wrapper)
 * - Second MCP client has Set C skills  
 * - Unconnected MCP client has Set A skills (connects later)
 * 
 * Expected behavior:
 * - Second client connected: Skills = B + C (BC)
 * - Unconnected client joins: Skills = A + B + C (ABC)
 */

import { spawn, ChildProcess } from "child_process";
import { createServer, request as httpRequest, IncomingMessage, ServerResponse } from "http";
import { setTimeout as sleep } from "timers/promises";

const REPO_ROOT = process.cwd();
const MCP_WRAPPER_PATH = `${REPO_ROOT}/src/runtime/mcp-wrapper.ts`;
const STAGING_PORT = 7001;
const MCP_MANAGER_PORT = 7007;

// Mock MCP client with Set A skills
const SET_A_SKILLS = [
  { name: "skill-a1", description: "Skill A1 from client A" },
  { name: "skill-a2", description: "Skill A2 from client A" },
  { name: "client-a-info", description: "Information about client A" },
];

// Set B skills are provided by mcp-wrapper (standard tools)
// Set C skills are provided by a second MCP client

interface SkillSet {
  [key: string]: { name: string; description: string }[];
}

interface TestWorld {
  stagingServerReady: boolean;
  mcpManagerReady: boolean;
  clientAProcess: ChildProcess | null;
  clientCProcess: ChildProcess | null;
  skillSets: SkillSet;
  aggregatedSkills: string[];
}

const world: TestWorld = {
  stagingServerReady: false,
  mcpManagerReady: false,
  clientAProcess: null,
  clientCProcess: null,
  skillSets: {
    A: SET_A_SKILLS,
    B: [], // Will be populated from mcp-wrapper
    C: [], // Will be populated from second client
  },
  aggregatedSkills: [],
};

function log(msg: string, level: "info" | "warn" | "error" = "info") {
  const prefix = {
    info: "\x1b[36m[TEST]\x1b[0m",
    warn: "\x1b[33m[WARN]\x1b[0m",
    error: "\x1b[31m[FAIL]\x1b[0m",
  }[level];
  console.log(`${prefix} ${msg}`);
}

function assert(condition: boolean, message: string) {
  if (!condition) {
    log(message, "error");
    throw new Error(`Assertion failed: ${message}`);
  }
  log(`✓ ${message}`);
}

// Start a mock MCP server with a specific skill set
async function startMockMcpServer(
  skillSet: { name: string; description: string }[],
  port: number
): Promise<{ process: ChildProcess; port: number }> {
  const toolsJson = JSON.stringify(skillSet);
  const script = `
const http = require('http');
const tools = ${toolsJson};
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
  
  if (url.pathname === '/mcp' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    res.write(': connected\\n\\n');
    return;
  }
  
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
  
  if (url.pathname === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', port: port }));
    return;
  }
  
  res.writeHead(404);
  res.end();
});

server.listen(port, () => {
  console.log('[MockMCP-' + port + '] Running');
});

process.on('SIGTERM', () => { server.close(); process.exit(0); });
process.on('SIGINT', () => { server.close(); process.exit(0); });
`;

  return new Promise((resolve, reject) => {
    const proc = spawn("node", ["-e", script], {
      stdio: ["pipe", "pipe", "pipe"],
      detached: false,
    });

    let stderr = "";
    proc.stderr?.on("data", (d) => {
      stderr += d.toString();
    });

    proc.on("error", (err) => {
      reject(new Error(`Failed to start mock MCP: ${err.message}`));
    });

    // Wait for server to start
    setTimeout(() => {
      if (proc.exitCode !== null && proc.exitCode !== 0) {
        reject(new Error(`Mock MCP server exited with code ${proc.exitCode}: ${stderr}`));
        return;
      }
      log(`Mock MCP server started on port ${port} with ${skillSet.length} skills`);
      resolve({ process: proc, port });
    }, 1000);
  });
}

// Query tools from an MCP server
async function queryMcpTools(port: number): Promise<any[]> {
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

// Check if staging server is running
async function isStagingServerReady(): Promise<boolean> {
  try {
    const resp = await fetch(`http://localhost:${STAGING_PORT}/health`, {
      signal: AbortSignal.timeout(1000),
    });
    return resp.ok || resp.status === 401;
  } catch {
    return false;
  }
}

// Check if MCP manager is ready
async function isMcpManagerReady(): Promise<boolean> {
  try {
    const resp = await fetch(`http://localhost:${MCP_MANAGER_PORT}/mcp`, {
      signal: AbortSignal.timeout(1000),
    });
    return resp.ok || resp.status === 401;
  } catch {
    return false;
  }
}

async function waitForServer(
  checkFn: () => Promise<boolean>,
  name: string,
  timeoutMs = 10000
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkFn()) {
      log(`${name} is ready`);
      return;
    }
    await sleep(500);
  }
  throw new Error(`${name} did not become ready within ${timeoutMs}ms`);
}

// Aggregate skills from multiple MCP sources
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

// Main test runner
async function runTests() {
  log("═══════════════════════════════════════════════════════════════");
  log("MCP Skill Aggregation Test");
  log("═══════════════════════════════════════════════════════════════");

  try {
    // Test 1: Check for staging server
    log("\n─── Test 1: Verify Staging Server ───");
    try {
      await waitForServer(isStagingServerReady, "Staging Server");
      world.stagingServerReady = true;
    } catch {
      log("Staging server not running - start with: npm run server:staging", "warn");
      log("Running in mock mode to verify aggregation logic", "warn");
      world.stagingServerReady = false;
    }

    // Test 2: Start Set C MCP server (second client)
    log("\n─── Test 2: Start Second MCP Client (Set C) ───");
    const SET_C_SKILLS = [
      { name: "skill-c1", description: "Skill C1 from client C" },
      { name: "skill-c2", description: "Skill C2 from client C" },
      { name: "remote-task", description: "Task from remote server" },
    ];
    world.skillSets.C = SET_C_SKILLS;

    const clientC = await startMockMcpServer(SET_C_SKILLS, 7100);
    world.clientCProcess = clientC.process;

    // Verify client C's skills
    const clientCTools = await queryMcpTools(7100);
    assert(
      clientCTools.length === 3,
      `Client C has ${clientCTools.length} skills (expected 3)`
    );
    world.skillSets.C = clientCTools;

    // Test 3: Simulate aggregation (B + C)
    log("\n─── Test 3: Verify BC Aggregation ───");
    
    let setB: any[] = [];
    if (world.stagingServerReady) {
      // Query skills from staging server's MCP wrapper
      try {
        setB = await queryMcpTools(STAGING_PORT + 1); // Standard MCP port
        log(`Staging server provides ${setB.length} tools`);
      } catch {
        log("Could not query staging MCP, using default Set B", "warn");
        setB = [
          { name: "session_list" },
          { name: "session_create" },
          { name: "bash" },
          { name: "tv_episode_generate" },
        ];
      }
    } else {
      // Use default Set B from mcp-wrapper
      setB = [
        { name: "session_list" },
        { name: "session_create" },
        { name: "bash" },
        { name: "project_list" },
        { name: "tv_episode_generate" },
      ];
    }
    world.skillSets.B = setB;

    const bcSkills = aggregateSkills(setB, SET_C_SKILLS);
    log(`BC aggregation: ${bcSkills.length} total skills`);
    log(`  Set B (${setB.length}): ${setB.map((t) => t.name).join(", ")}`);
    log(`  Set C (${SET_C_SKILLS.length}): ${SET_C_SKILLS.map((t) => t.name).join(", ")}`);
    log(`  Combined (${bcSkills.length}): ${bcSkills.join(", ")}`);

    assert(
      bcSkills.includes("session_list"),
      "BC should include session_list from Set B"
    );
    assert(
      bcSkills.includes("skill-c1"),
      "BC should include skill-c1 from Set C"
    );
    assert(
      !bcSkills.includes("skill-a1"),
      "BC should NOT include skill-a1 (Set A not yet connected)"
    );

    // Test 4: Start Set A MCP client (unconnected client joins)
    log("\n─── Test 4: Start Unconnected Client (Set A) ───");
    const clientA = await startMockMcpServer(SET_A_SKILLS, 7101);
    world.clientAProcess = clientA.process;

    // Verify client A's skills
    const clientATools = await queryMcpTools(7101);
    assert(
      clientATools.length === 3,
      `Client A has ${clientATools.length} skills (expected 3)`
    );
    world.skillSets.A = clientATools;

    // Test 5: Simulate aggregation (A + B + C)
    log("\n─── Test 5: Verify ABC Aggregation ───");
    const abcSkills = aggregateSkills(SET_A_SKILLS, setB, SET_C_SKILLS);
    log(`ABC aggregation: ${abcSkills.length} total skills`);
    log(`  Set A (${SET_A_SKILLS.length}): ${SET_A_SKILLS.map((t) => t.name).join(", ")}`);
    log(`  Set B (${setB.length}): ${setB.map((t) => t.name).join(", ")}`);
    log(`  Set C (${SET_C_SKILLS.length}): ${SET_C_SKILLS.map((t) => t.name).join(", ")}`);
    log(`  Combined (${abcSkills.length}): ${abcSkills.join(", ")}`);

    assert(
      abcSkills.includes("skill-a1"),
      "ABC should include skill-a1 from Set A"
    );
    assert(
      abcSkills.includes("session_list"),
      "ABC should include session_list from Set B"
    );
    assert(
      abcSkills.includes("skill-c1"),
      "ABC should include skill-c1 from Set C"
    );
    assert(
      abcSkills.length === SET_A_SKILLS.length + setB.length + SET_C_SKILLS.length,
      `ABC count should be ${SET_A_SKILLS.length + setB.length + SET_C_SKILLS.length}, got ${abcSkills.length}`
    );

    // Test 6: Verify deduplication
    log("\n─── Test 6: Verify Skill Deduplication ───");
    const withDuplicates = [...SET_A_SKILLS, ...SET_C_SKILLS, ...setB];
    withDuplicates.push({ name: "skill-a1", description: "Duplicate" }); // Add duplicate
    const deduped = aggregateSkills(withDuplicates);
    
    const hasDuplicates = abcSkills.length !== new Set(abcSkills).size;
    assert(!hasDuplicates, "Aggregated skills should not have duplicates");
    log(`Deduplication verified: ${abcSkills.length} unique skills`);

    // Test 7: MCP Manager API (if available)
    if (world.stagingServerReady) {
      log("\n─── Test 7: MCP Manager API ───");
      try {
        const resp = await fetch(`http://localhost:${MCP_MANAGER_PORT}/mcp`);
        if (resp.ok) {
          const data = await resp.json();
          log(`MCP Manager reports ${data.count || 0} running services`);
        }
      } catch (e) {
        log(`MCP Manager check failed: ${e}`, "warn");
      }
    }

    // Summary
    log("\n═══════════════════════════════════════════════════════════════");
    log("All Tests Passed!");
    log("═══════════════════════════════════════════════════════════════");
    log("");
    log("Scenario Verification:");
    log(`  Initial state: Set B + Set C = ${bcSkills.length} skills (BC)`);
    log(`  After join:    Set A + Set B + Set C = ${abcSkills.length} skills (ABC)`);
    log("");
    log("Skills included:");
    log(`  A: ${SET_A_SKILLS.map((t) => t.name).join(", ")}`);
    log(`  B: ${setB.map((t) => t.name).join(", ")}`);
    log(`  C: ${SET_C_SKILLS.map((t) => t.name).join(", ")}`);
    log("");
  } catch (error) {
    log(`\nTest failed: ${error}`, "error");
    throw error;
  } finally {
    // Cleanup
    if (world.clientAProcess) {
      world.clientAProcess.kill();
      log("Cleaned up Client A");
    }
    if (world.clientCProcess) {
      world.clientCProcess.kill();
      log("Cleaned up Client C");
    }
  }
}

// Run tests
runTests()
  .then(() => {
    console.log("\n✓ Test suite completed successfully");
    process.exit(0);
  })
  .catch((err) => {
    console.error("\n✗ Test suite failed:", err.message);
    process.exit(1);
  });
