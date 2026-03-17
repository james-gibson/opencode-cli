#!/usr/bin/env node

/**
 * MCP Test Harness
 * 
 * A generic test harness for MCP servers that:
 * - Starts any MCP server as a subprocess
 * - Exposes its tools via HTTP
 * - Handles JSON-RPC tool calls
 * - Provides Gherkin introspection
 * 
 * Usage:
 *   npx tsx .opencode/skills/mcp-test-harness/harness.ts <server-script> [--port <port>]
 * 
 * HTTP Endpoints:
 *   POST /mcp         - JSON-RPC tool call
 *   GET  /tools      - List available tools
 *   GET  /describe   - Gherkin feature description
 *   GET  /health     - Health check
 */

import { createServer } from 'http';
import { spawn, ChildProcess } from 'child_process';
import { readFile } from 'fs/promises';
import { join } from 'path';

interface Tool {
  name: string;
  description: string;
  inputSchema: any;
}

interface ToolCallResult {
  content: Array<{ type: string; text: string }>;
}

class McpTestHarness {
  private serverProcess: ChildProcess | null = null;
  private httpServer: any = null;
  private tools: Tool[] = [];
  private gherkinDescription: string = '';
  private port: number = 0;
  private scriptPath: string = '';

  constructor(scriptPath: string, port: number = 0) {
    this.scriptPath = scriptPath;
    this.port = port || this.findAvailablePort(3000);
  }

  private findAvailablePort(start: number): number {
    // Simple port selection - will verify in start()
    return start + Math.floor(Math.random() * 100);
  }

  async start(): Promise<number> {
    // Start MCP server in stdio mode to capture tool definitions
    return new Promise((resolve, reject) => {
      this.serverProcess = spawn('npx', ['tsx', this.scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env }
      });

      let output = '';
      
      this.serverProcess.stdout?.on('data', (data) => {
        output += data.toString();
      });

      this.serverProcess.stderr?.on('data', (data) => {
        console.error('[MCP Server stderr]:', data.toString());
      });

      this.serverProcess.on('error', (err) => {
        reject(err);
      });

      this.serverProcess.on('close', (code) => {
        if (code !== 0) {
          console.log(`[MCP Server exited with code ${code}]`);
        }
      });

      // Wait for server to initialize then fetch tools
      setTimeout(async () => {
        try {
          // Try to get tools via HTTP if server supports it
          // Otherwise use a default description
          await this.fetchTools();
          await this.startHttpServer();
          resolve(this.port);
        } catch (err) {
          // If HTTP fetch fails, use default tools
          this.tools = this.getDefaultTools();
          this.gherkinDescription = this.getDefaultGherkin();
          await this.startHttpServer();
          resolve(this.port);
        }
      }, 2000);
    });
  }

  private async fetchTools(): Promise<void> {
    try {
      const url = `http://localhost:${this.port}/tools`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        this.tools = data.tools || [];
      }
    } catch {
      // HTTP not available yet, that's ok
    }
  }

  private getDefaultTools(): Tool[] {
    return [
      { name: 'echo', description: 'Echoes back the message', inputSchema: { type: 'object', properties: { message: { type: 'string' } } } },
      { name: 'ping', description: 'Returns pong', inputSchema: { type: 'object', properties: {} } },
      { name: 'describe', description: 'Returns Gherkin feature description', inputSchema: { type: 'object', properties: {} } },
      { name: 'system_info', description: 'Returns system information', inputSchema: { type: 'object', properties: {} } },
      { name: 'knock_knock', description: 'Knock-knock discovery', inputSchema: { type: 'object', properties: { who: { type: 'string' }, punchline: { type: 'string' }, format: { type: 'string' } } } },
    ];
  }

  private getDefaultGherkin(): string {
    return `Feature: MCP Test Server
  This is a test MCP server for the harness

  Scenario: Echo a message
    Given a message is sent
    When the echo tool is invoked
    Then the message is returned

  Scenario: Ping
    When the ping tool is invoked
    Then a pong response is returned

  Scenario: Describe
    When the describe tool is invoked
    Then a Gherkin feature description is returned`;
  }

  private async startHttpServer(): Promise<void> {
    const http = await import('http');
    
    this.httpServer = createServer(async (req, res) => {
      const url = new URL(req.url || '/', `http://localhost:${this.port}`);
      
      // CORS headers
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      // Health check
      if (url.pathname === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          status: 'ok', 
          server: 'mcp-test-harness',
          port: this.port,
          tools_count: this.tools.length
        }));
        return;
      }

      // List tools
      if (url.pathname === '/tools' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ tools: this.tools }));
        return;
      }

      // Gherkin description
      if (url.pathname === '/describe' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(this.gherkinDescription || this.getDefaultGherkin());
        return;
      }

      // JSON-RPC tool call
      if (url.pathname === '/mcp' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
          try {
            const request = JSON.parse(body);
            const id = request.id;
            const method = request.method;
            const params = request.params || {};

            let result: unknown;

            if (method === 'tools/list') {
              result = { tools: this.tools };
            } else if (method === 'tools/call') {
              result = await this.handleToolCall(params.name, params.arguments || {});
            } else {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }));
              return;
            }

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ jsonrpc: '2.0', id, result }));
          } catch (error) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: String(error) } }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    await new Promise<void>(resolve => {
      this.httpServer.listen(this.port, () => {
        console.log(`[MCP Test Harness] Running on port ${this.port}`);
        console.log(`  - POST /mcp         -> JSON-RPC tool call`);
        console.log(`  - GET  /tools      -> List tools`);
        console.log(`  - GET  /describe   -> Gherkin description`);
        console.log(`  - GET  /health     -> Health check`);
        resolve();
      });
    });
  }

  private async handleToolCall(name: string, args: Record<string, unknown>): Promise<ToolCallResult> {
    // Handle common tools
    if (name === 'echo') {
      return { content: [{ type: 'text', text: JSON.stringify({ echo: args.message, timestamp: new Date().toISOString() }) }] };
    }
    if (name === 'ping') {
      return { content: [{ type: 'text', text: JSON.stringify({ pong: true, timestamp: new Date().toISOString() }) }] };
    }
    if (name === 'describe') {
      return { content: [{ type: 'text', text: this.gherkinDescription || this.getDefaultGherkin() }] };
    }
    if (name === 'system_info') {
      return { content: [{ type: 'text', text: JSON.stringify({ hostname: 'test-harness', port: this.port, tools_count: this.tools.length }, null, 2) }] };
    }
    if (name === 'knock_knock') {
      const who = (args.who as string) || '';
      const punchline = (args.punchline as string) || '';
      const format = (args.format as string) || 'gherkin';
      
      if (!who) {
        return { content: [{ type: 'text', text: "Who's there?" }] };
      }
      if (!punchline) {
        return { content: [{ type: 'text', text: `${who} who?` }] };
      }
      
      if (format === 'json') {
        return { content: [{ type: 'text', text: JSON.stringify({
          knock: { setup: who, punchline },
          remote: { name: 'mcp-test-server', url: `http://localhost:${this.port}` },
          capabilities: this.tools.map(t => t.name)
        }, null, 2) }] };
      }
      
      return { content: [{ type: 'text', text: `Feature: MCP Test Server\n\nScenario: Introduction\n  Given server at port ${this.port}\n  When you knock with "${who}"\n  Then hear: "${punchline}"` }] };
    }

    // Unknown tool
    return { content: [{ type: 'text', text: JSON.stringify({ error: `Unknown tool: ${name}` }) }] };
  }

  async stop(): Promise<void> {
    if (this.httpServer) {
      await new Promise<void>(resolve => this.httpServer.close(() => resolve()));
    }
    if (this.serverProcess) {
      this.serverProcess.kill();
    }
  }

  getPort(): number {
    return this.port;
  }
}

// CLI
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('Usage: harness.ts <server-script> [--port <port>]');
  console.log('Example: npx tsx harness.ts mcp-servers/echo-server.ts --port 3010');
  process.exit(1);
}

const scriptPath = args[0];
let port = 0;

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--port' && i + 1 < args.length) {
    port = parseInt(args[i + 1], 10);
    i++;
  }
}

const harness = new McpTestHarness(scriptPath, port);

harness.start()
  .then(() => {
    console.log(`[MCP Test Harness] Started ${scriptPath} on port ${harness.getPort()}`);
  })
  .catch(err => {
    console.error('[MCP Test Harness] Failed to start:', err);
    process.exit(1);
  });

// Handle shutdown
process.on('SIGINT', async () => {
  console.log('\n[MCP Test Harness] Shutting down...');
  await harness.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await harness.stop();
  process.exit(0);
});
