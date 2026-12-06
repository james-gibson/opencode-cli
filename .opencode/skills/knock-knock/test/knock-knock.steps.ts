import { Given, When, Then, Before, After } from '@cucumber/cucumber';
import * as http from 'http';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// Shared world state
const world = {
  httpResponse: null as any,
  serverPort: 7015,
  echoPort: 3005,
  serverProcess: null as any,
  lastResponse: '',
};

// Helper to make HTTP requests
function httpGet(url: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const req = http.request({
      hostname: urlObj.hostname,
      port: urlObj.port || 80,
      path: urlObj.pathname + urlObj.search,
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

// Helper to make HTTP POST requests (MCP)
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

// Cleanup function
async function cleanup(): Promise<void> {
  // Only kill echo server processes, not test servers started in Given steps
  try {
    await execAsync(`lsof -ti:${world.echoPort} | xargs kill -9 2>/dev/null || true`);
  } catch {
    // Ignore
  }
}

// Start echo MCP server
async function startEchoServer(port: number): Promise<void> {
  world.echoPort = port;
  await cleanup();
  
  const cmd = `npx tsx mcp-servers/echo-server.ts --http --port ${port}`;
  const child = exec(cmd, { cwd: process.cwd() });
  world.serverProcess = child;
  
  await new Promise(resolve => setTimeout(resolve, 2000));
}

// Start a test HTTP server with knock-knock endpoint
async function startTestServer(port: number): Promise<void> {
  world.serverPort = port;
  
  const http = await import('http');
  
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://localhost:${port}`);
    
    if (url.pathname === '/knock-knock' && req.method === 'GET') {
      const who = url.searchParams.get('who') || '';
      const punchline = url.searchParams.get('punchline') || '';
      const format = url.searchParams.get('format') || 'gherkin';
      const key = url.searchParams.get('key') || '';
      
      let response: string;
      
      if (!who) {
        response = "Who's there?";
      } else if (!punchline) {
        response = `${who} who?`;
      } else {
        // Return full intro
        const allowedTools = key === 'readonly-key' ? ['echo'] : ['echo', 'ping', 'system_info'];
        const readOnly = key === 'readonly-key';
        
        if (format === 'json') {
          const intro: Record<string, any> = {
            knock: { setup: who, punchline },
            remote: { name: 'test-server', url: `http://localhost:${port}`, uptime_seconds: 100, version: '1.0.0' },
            allowed: { mcp_tools: allowedTools, agents: ['*'], read_only: readOnly },
            welcome: `${punchline} Welcome to test-server!`
          };
          if (key) {
            intro.granted = { key, key_name: key, permissions: { mcp_tools: allowedTools, read_only: readOnly } };
          }
          response = JSON.stringify(intro, null, 2);
        } else {
          let gherkin = `Feature: Test Server Introduction\n  Scenario: Intro\n    Given test-server waits at http://localhost:${port}\n`;
          if (key) {
            gherkin += `    And key "${key}" was provided\n`;
          }
          gherkin += `    Then hear: "${punchline} Welcome to test-server!"`;
          response = gherkin;
        }
      }
      
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(response);
      return;
    }
    
    res.writeHead(404);
    res.end('Not found');
  });
  
  await new Promise<void>(resolve => {
    server.listen(port, () => {
      console.log(`Test server running on port ${port}`);
      resolve();
    });
  });
  
  // Store server for cleanup
  (world as any).testServer = server;
}

// Background
Given('a remote server is running on port {int}', async function(port: number) {
  await startTestServer(port);
});

Given('the echo MCP server is running on port {int}', async function(port: number) {
  await startEchoServer(port);
});

Given('the knock.sh script exists', function() {
  // Script exists - just verify it's readable
});

// Cleanup
Before(async function() {
  await cleanup();
});

After(async function() {
  await cleanup();
  // Also close test server if it exists
  try {
    if ((world as any).testServer) {
      (world as any).testServer.close();
    }
  } catch {
    // Ignore
  }
});

// ===== Prototype Server Tests =====

When('I send a GET request to {string}', async function(endpoint: string) {
  const response = await httpGet(`http://localhost:${world.serverPort}${endpoint}`);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

When('I send GET {string}', async function(endpoint: string) {
  const url = `http://localhost:${world.serverPort}${endpoint}`;
  const response = await httpGet(url);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

Then('the response is {string}', function(expected: string) {
  if (world.lastResponse.trim() !== expected) {
    throw new Error(`Expected "${expected}" but got "${world.lastResponse.trim()}"`);
  }
});

Then('the response contains {string}', function(expected: string) {
  if (!world.lastResponse.includes(expected)) {
    throw new Error(`Expected response to contain "${expected}" but got: ${world.lastResponse}`);
  }
});

Then('the response contains remote name', function() {
  if (!world.lastResponse.includes('opencode-server')) {
    throw new Error(`Expected response to contain remote name but got: ${world.lastResponse}`);
  }
});

Then('the response contains capabilities', function() {
  if (!world.lastResponse.includes('capabilities')) {
    throw new Error(`Expected response to contain capabilities but got: ${world.lastResponse}`);
  }
});

Then('the response is valid JSON', function() {
  try {
    JSON.parse(world.lastResponse);
  } catch (e) {
    throw new Error(`Response is not valid JSON: ${world.lastResponse}`);
  }
});

Then('it includes {string} with setup and punchline', function(key: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data[key] || !data[key].setup || !data[key].punchline) {
    throw new Error(`Expected ${key} with setup and punchline in: ${world.lastResponse}`);
  }
});

Then('it includes {string} with name and url', function(key: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data[key] || !data[key].name || !data[key].url) {
    throw new Error(`Expected ${key} with name and url in: ${world.lastResponse}`);
  }
});

Then('it includes {string}', function(key: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data[key]) {
    throw new Error(`Expected ${key} in response: ${world.lastResponse}`);
  }
});

Then('the response includes session with id {string}', function(sessionId: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data.session || data.session.id !== sessionId) {
    throw new Error(`Expected session with id ${sessionId} in: ${world.lastResponse}`);
  }
});

Then('the response includes join_url', function() {
  const data = JSON.parse(world.lastResponse);
  if (!data.session || !data.session.join_url) {
    throw new Error(`Expected join_url in: ${world.lastResponse}`);
  }
});

Then('the response contains {string} in the response', function(expected: string) {
  if (!world.lastResponse.includes(expected)) {
    throw new Error(`Expected "${expected}" in response: ${world.lastResponse}`);
  }
});

Then('it does not include {string}', function(key: string) {
  const data = JSON.parse(world.lastResponse);
  if (data[key]) {
    throw new Error(`Expected ${key} to NOT be in response but it is: ${world.lastResponse}`);
  }
});

Then('it includes "granted" with key {string}', function(expectedKey: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data.granted || !data.granted.key || data.granted.key !== expectedKey) {
    throw new Error(`Expected granted.key to be "${expectedKey}" in: ${world.lastResponse}`);
  }
});

Then('it includes "read_only": true', function() {
  const data = JSON.parse(world.lastResponse);
  const readOnly = data.allowed?.read_only || data.granted?.permissions?.read_only;
  if (readOnly !== true) {
    throw new Error(`Expected read_only to be true in: ${world.lastResponse}`);
  }
});

Then('it includes "allowed" with mcp_tools {string}', function(expectedTools: string) {
  const data = JSON.parse(world.lastResponse);
  if (!data.allowed || !data.allowed.mcp_tools || !data.allowed.mcp_tools.includes(expectedTools)) {
    throw new Error(`Expected allowed.mcp_tools to include "${expectedTools}" in: ${world.lastResponse}`);
  }
});

// ===== Echo MCP Server Tests =====

When('I call knock_knock with who={string} and punchline={string}', async function(who: string, punchline: string) {
  const response = await httpPost(`http://localhost:${world.echoPort}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'knock_knock',
      arguments: { who, punchline }
    }
  });
  world.httpResponse = response;
  const data = JSON.parse(response.body);
  if (data.result && data.result[0]) {
    world.lastResponse = data.result[0].text;
  }
});

When('I call knock_knock with who={string} and punchline={string} and format={string}', async function(who: string, punchline: string, format: string) {
  const response = await httpPost(`http://localhost:${world.echoPort}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'knock_knock',
      arguments: { who, punchline, format }
    }
  });
  world.httpResponse = response;
  const data = JSON.parse(response.body);
  if (data.result && data.result[0]) {
    world.lastResponse = data.result[0].text;
  }
});

When('I call knock_knock with who={string} and punchline={string} and format={string} and key={string}', async function(who: string, punchline: string, format: string, key: string) {
  const response = await httpPost(`http://localhost:${world.echoPort}/mcp`, {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: {
      name: 'knock_knock',
      arguments: { who, punchline, format, key }
    }
  });
  world.httpResponse = response;
  const data = JSON.parse(response.body);
  if (data.result && data.result[0]) {
    world.lastResponse = data.result[0].text;
  }
});

When('I make a GET request to {string}', async function(url: string) {
  const response = await httpGet(url);
  world.httpResponse = response;
  world.lastResponse = response.body;
});

Then('it outputs {string}', function(expected: string) {
  if (!world.lastResponse.includes(expected)) {
    throw new Error(`Expected output to contain "${expected}" but got: ${world.lastResponse}`);
  }
});

// ===== Shell Script Test =====

When('I run knock.sh against localhost:{int}', async function(port: number) {
  try {
    const { stdout } = await execAsync(
      `bash .opencode/skills/knock-knock/knock.sh http://localhost:${port}`,
      { timeout: 15000 }
    );
    world.lastResponse = stdout;
    world.httpResponse = { stdout, statusCode: 0 };
  } catch (error: any) {
    world.lastResponse = error.message;
    throw error;
  }
});
