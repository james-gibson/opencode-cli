import { Given, When, Then, Before, After } from '@cucumber/cucumber';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as http from 'http';

const execAsync = promisify(exec);

// Shared world state
const world = {
  harnessProcess: null as any,
  harnessPort: 3000,
  lastResponse: '',
  httpResponse: null as any,
};

// Track running harnesses
const runningHarnesses: Map<string, number> = new Map();

// Helper to make HTTP requests
function httpGet(url: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const req = http.request({
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname,
      method: 'GET',
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode || 0, body });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

// Helper to make HTTP POST requests (MCP JSON-RPC)
function httpPost(url: string, data: any): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const bodyStr = JSON.stringify(data);
    const req = http.request({
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(bodyStr),
      },
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        resolve({ statusCode: res.statusCode || 0, body });
      });
    });
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

// Start MCP test harness
async function startMcpHarness(name: string, scriptPath: string, port: number): Promise<void> {
  // Kill existing harness with same name if any
  if (runningHarnesses.has(name)) {
    try {
      await execAsync(`lsof -ti:${runningHarnesses.get(name)} | xargs kill -9 2>/dev/null || true`);
    } catch {
      // Ignore
    }
  }
  
  world.harnessPort = port;
  
  // Start harness in background
  const cmd = `npx tsx .opencode/skills/mcp-test-harness/harness.ts ${scriptPath} --port ${port}`;
  const child = exec(cmd, { cwd: process.cwd() });
  world.harnessProcess = child;
  
  // Wait for harness to start
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  runningHarnesses.set(name, port);
}

// Cleanup
async function cleanup(): Promise<void> {
  for (const [name, port] of runningHarnesses) {
    try {
      await execAsync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`);
    } catch {
      // Ignore
    }
  }
  runningHarnesses.clear();
}

// ===== Step Definitions =====

// Start harness
Given('an MCP server {string} is running at {string}', async function(name: string, scriptPath: string) {
  const port = 3000 + runningHarnesses.size;
  await startMcpHarness(name, scriptPath, port);
  world.harnessPort = port;
});

Given('an MCP server is running on port {int}', async function(port: number) {
  world.harnessPort = port;
});

// List tools
When('I list all available tools', async function() {
  const response = await httpGet(`http://localhost:${world.harnessPort}/tools`);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

When('I list all tools', async function() {
  const response = await httpGet(`http://localhost:${world.harnessPort}/tools`);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

// Get Gherkin description
When('I get the Gherkin description', async function() {
  const response = await httpGet(`http://localhost:${world.harnessPort}/describe`);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

// Call a tool via HTTP
When('I call tool {string} with {string} {string}', async function(toolName: string, argName: string, argValue: string) {
  const response = await httpPost(`http://localhost:${world.harnessPort}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: toolName,
      arguments: { [argName]: argValue }
    }
  });
  world.httpResponse = response;
  const data = JSON.parse(response.body);
  if (data.result && data.result[0]) {
    world.lastResponse = data.result[0].text;
  } else {
    world.lastResponse = response.body;
  }
});

// Call tool with multiple args
When('I call tool {string} with', async function(toolName: string, dataTable: any) {
  const args: Record<string, string> = {};
  // Handle data table if provided
  const response = await httpPost(`http://localhost:${world.harnessPort}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: toolName,
      arguments: args
    }
  });
  world.httpResponse = response;
  const respData = JSON.parse(response.body);
  if (respData.result && respData.result[0]) {
    world.lastResponse = respData.result[0].text;
  } else {
    world.lastResponse = response.body;
  }
});

// ===== Assertions =====

Then('the response should contain {string}', function(expected: string) {
  if (!world.lastResponse.includes(expected)) {
    throw new Error(`Expected response to contain "${expected}" but got: ${world.lastResponse}`);
  }
});

Then('the response should not contain {string}', function(expected: string) {
  if (world.lastResponse.includes(expected)) {
    throw new Error(`Expected response to NOT contain "${expected}" but got: ${world.lastResponse}`);
  }
});

Then('I should see tool {string}', function(toolName: string) {
  const data = JSON.parse(world.lastResponse);
  const tools = data.tools || [];
  if (!tools.some((t: any) => t.name === toolName)) {
    throw new Error(`Expected to see tool "${toolName}" but got: ${JSON.stringify(tools)}`);
  }
});

Then('I should see tools {string}', async function(toolList: string) {
  const tools = toolList.split(',').map(t => t.trim().replace(/"/g, ''));
  const data = JSON.parse(world.lastResponse);
  const serverTools = data.tools || [];
  
  for (const tool of tools) {
    if (!serverTools.some((t: any) => t.name === tool)) {
      throw new Error(`Expected to see tool "${tool}" but got: ${JSON.stringify(serverTools)}`);
    }
  }
});

Then('the response is valid JSON', function() {
  try {
    JSON.parse(world.lastResponse);
  } catch (e) {
    throw new Error(`Response is not valid JSON: ${world.lastResponse}`);
  }
});

Then('the response contains {string}', function(expected: string) {
  if (!world.lastResponse.includes(expected)) {
    throw new Error(`Expected "${expected}" in response but got: ${world.lastResponse}`);
  }
});

// ===== Hooks =====

Before(async function() {
  await cleanup();
});

After(async function() {
  await cleanup();
});
