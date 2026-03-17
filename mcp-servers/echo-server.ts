#!/usr/bin/env node

import { createServer } from 'http';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import os, { cpus, hostname, platform, arch, uptime } from 'node:os';

let PORT = process.env.PORT || 3000;

// Knock-knock key storage
const knockKnockKeys: Record<string, any> = {
  "default-key": {
    name: "Default Access",
    permissions: {
      mcp_tools: ["*"],
      agents: ["*"],
      session: { max_active: 5, duration_minutes: 480 },
      read_only: false,
    },
  },
  "readonly-key": {
    name: "Read Only Access",
    permissions: {
      mcp_tools: ["echo"],
      agents: [],
      session: { max_active: 3, duration_minutes: 60 },
      read_only: true,
    },
  },
};

// Parse CLI arguments
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && i + 1 < args.length) {
    const portArg = args[i + 1];
    if (portArg) {
      PORT = parseInt(portArg, 10);
    }
  }
  // --key <name>:<tools>:<readonly> format: --key debug:echo,ping,system_info:false
  if (args[i] === '--key' && i + 1 < args.length) {
    const keyArg = args[i + 1];
    if (keyArg) {
      const parts = keyArg.split(':');
      const keyName = parts[0] || 'custom';
      const tools = parts[1] || 'echo';
      const ro = parts[2] === 'true';
      knockKnockKeys[keyName] = {
        name: keyName,
        permissions: {
          mcp_tools: tools.split(','),
          agents: [],
          session: { max_active: 3, duration_minutes: 120 },
          read_only: ro,
        },
      };
    }
  }
}
const HOSTNAME = os.hostname();
const CWD = process.cwd();
const PID = process.pid;

// Detect running mode
const isHttpMode = process.argv.includes('--http');

// Gherkin service definition for this MCP server
const GHERKIN_DEFINITION = `Feature: Echo MCP Server
  As a developer
  I need a test MCP server
  So I can verify MCP connectivity and test tooling

  Scenario: Echo a message
    Given a message is sent to the server
    When the echo tool is invoked
    Then the server returns the message with a timestamp

  Scenario: Health check
    Given a client needs to verify server availability
    When the ping tool is invoked
    Then the server returns a pong response with timestamp

  Scenario: Kitchen sink response
    Given a client needs complex data structures
    When the kitchen_sink tool is invoked
    Then the server returns various data types including strings, numbers, booleans, null, arrays, and nested objects

  Scenario: Server introspection
    Given a client needs to know server capabilities
    When the describe tool is invoked
    Then the server returns this Gherkin feature definition

  Scenario: System information
    Given a client needs runtime metadata
    When the system_info tool is invoked
    Then the server returns hostname, PID, cwd, port, mode, and endpoint URL`;

// MCP tool handlers for HTTP mode
async function handleListTools() {
  return {
    tools: [
      {
        name: 'echo',
        description: 'Echoes back the message sent to it. Perfect for testing MCP connectivity.',
        inputSchema: {
          type: 'object',
          properties: {
            message: { type: 'string', description: 'The message to echo back' },
          },
          required: ['message'],
        },
      },
      {
        name: 'ping',
        description: 'Returns pong. Useful for health checks.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'kitchen_sink',
        description: 'Returns a structured response with various data types to test complex responses.',
        inputSchema: {
          type: 'object',
          properties: {
            include_array: { type: 'boolean', description: 'Include an array in response' },
            include_object: { type: 'boolean', description: 'Include a nested object in response' },
          },
        },
      },
      {
        name: 'describe',
        description: 'Returns this server\'s Gherkin feature definition describing what it does.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'system_info',
        description: 'Returns runtime information: hostname, PID, cwd, port, mode, and endpoint URL.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'knock_knock',
        description: 'Remote discovery via knock-knock joke protocol. Returns "Who\'s there?" if no args, "[who] who?" if only "who" provided, or full intro in Gherkin/JSON if all args provided. Use "key" parameter to authenticate.',
        inputSchema: {
          type: 'object',
          properties: {
            who: { type: 'string', description: 'The "who\'s there?" response (e.g., "Session link")' },
            punchline: { type: 'string', description: 'The joke punchline (e.g., "Link-edy link link!")' },
            format: { type: 'string', enum: ['gherkin', 'json'], description: 'Response format: gherkin or json' },
            key: { type: 'string', description: 'API key for authentication (grants permissions)' },
          },
        },
      },
    ],
  };
}

async function handleCallTool(name: string, args: Record<string, unknown>) {
  if (name === 'echo') {
    return { content: [{ type: 'text', text: JSON.stringify({ echo: args.message, timestamp: new Date().toISOString() }) }] };
  }
  if (name === 'ping') {
    return { content: [{ type: 'text', text: JSON.stringify({ pong: true, timestamp: new Date().toISOString() }) }] };
  }
  if (name === 'kitchen_sink') {
    const response: Record<string, unknown> = { string: 'Hello, World!', number: 42, boolean: true, null_value: null, timestamp: new Date().toISOString() };
    if (args.include_array) response.array = ['item1', 'item2', 'item3'];
    if (args.include_object) response.nested = { key: 'value', nested_array: [1, 2, 3] };
    return { content: [{ type: 'text', text: JSON.stringify(response) }] };
  }
  if (name === 'describe') {
    return { content: [{ type: 'text', text: GHERKIN_DEFINITION }] };
  }
  if (name === 'system_info') {
    return { content: [{ type: 'text', text: JSON.stringify({
      hostname: HOSTNAME,
      pid: PID,
      cwd: CWD,
      port: PORT,
      mode: 'http',
      endpoint: `http://${HOSTNAME}:${PORT}/mcp`,
      platform: os.platform(),
      arch: os.arch(),
      cpu_count: os.cpus().length,
      uptime_seconds: os.uptime(),
    }, null, 2) }] };
  }
  if (name === 'knock_knock') {
    const who = (args.who as string) || '';
    const punchline = (args.punchline as string) || '';
    const format = (args.format as string) || 'gherkin';
    const key = (args.key as string) || '';
    
    // Look up key permissions
    let keyPermissions: any = null;
    let keyName: string | null = null;
    if (key && knockKnockKeys[key]) {
      const keyData = knockKnockKeys[key];
      keyPermissions = keyData.permissions;
      keyName = keyData.name;
    }
    
    // Filter capabilities based on key permissions
    let allowedTools = ['echo', 'ping', 'kitchen_sink', 'describe', 'system_info', 'knock_knock'];
    let readOnly = false;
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
      if (keyPermissions.session?.duration_minutes) {
        sessionDuration = keyPermissions.session.duration_minutes;
      }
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
      if (format === 'json') {
        const intro: Record<string, any> = {
          knock: { setup: who, punchline },
          remote: {
            name: 'echo-mcp-server',
            url: `http://${HOSTNAME}:${PORT}`,
            uptime_seconds: Math.floor(os.uptime()),
            version: '1.0.0'
          },
          allowed: {
            mcp_tools: allowedTools,
            agents: keyPermissions?.agents || ['*'],
            read_only: readOnly
          },
          welcome: `${punchline} Welcome to echo-mcp-server!`
        };
        
        if (key) {
          intro.granted = {
            key,
            key_name: keyName || 'Unknown',
            permissions: keyPermissions || { note: 'No key provided - full access' }
          };
        }
        
        response = JSON.stringify(intro, null, 2);
      } else {
        const keyInfo = key ? `
  Scenario: Access granted
    Given key "${key}" was provided
    And key name is "${keyName || 'Unknown'}"
    Then access is granted with:
      - MCP tools: ${allowedTools.join(', ')}
      - Read only: ${readOnly}
      - Max duration: ${sessionDuration} minutes` : '';
        
        response = `Feature: Echo MCP Server Introduction
  This server introduces itself via knock-knock protocol

  Scenario: The knock-knock exchange
    Given echo-mcp-server waits at http://${HOSTNAME}:${PORT}
    When you knock with "${who}"
    And deliver punchline "${punchline}"
    Then prepare for introduction

  Scenario: Server identity
    Given this server echoes with love
    And uptime is ${Math.floor(os.uptime())} seconds
    When introduced
    Then know that "echo-mcp-server" is its name

  Scenario: Capabilities
    Given this server provides echo tool
    And ping tool returns pong
    And kitchen_sink returns complex data
    And describe returns Gherkin
    And system_info returns runtime metadata
    And knock_knock handles discovery
    Then use any tool as needed${keyInfo}

  Scenario: Final punchline
    Given you asked "${who} who?"
    Then hear: "${punchline} Welcome to echo-mcp-server!"`;
      }
    }
    
    return { content: [{ type: 'text', text: response }] };
  }
  throw new Error(`Unknown tool: ${name}`);
}

// Create HTTP server for remote MCP
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  
  // Health check endpoint
  if (url.pathname === '/health') {
    res.writeHead(200, { 
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ 
      status: 'ok', 
      server: 'echo-mcp',
      hostname: HOSTNAME,
      pid: PID,
      cwd: CWD,
      mode: isHttpMode ? 'http' : 'stdio',
      timestamp: new Date().toISOString() 
    }));
    return;
  }
  
  // Knock-knock endpoint for remote discovery
  if (url.pathname === '/knock-knock' && req.method === 'GET') {
    const who = url.searchParams.get('who') || '';
    const punchline = url.searchParams.get('punchline') || '';
    const format = url.searchParams.get('format') || 'gherkin';
    const key = url.searchParams.get('key') || '';
    
    // Look up key permissions
    let keyPermissions: any = null;
    let keyName: string | null = null;
    if (key && knockKnockKeys[key]) {
      const keyData = knockKnockKeys[key];
      keyPermissions = keyData.permissions;
      keyName = keyData.name;
    }
    
    // Filter capabilities based on key permissions
    let allowedTools = ['echo', 'ping', 'kitchen_sink', 'describe', 'system_info', 'knock_knock'];
    let readOnly = false;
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
      if (keyPermissions.session?.duration_minutes) {
        sessionDuration = keyPermissions.session.duration_minutes;
      }
    }
    
    let response: string;
    
    if (!who) {
      response = "Who's there?";
    } else if (!punchline) {
      response = `${who} who?`;
    } else {
      if (format === 'json') {
        const intro: Record<string, any> = {
          knock: { setup: who, punchline },
          remote: {
            name: 'echo-mcp-server',
            url: `http://${HOSTNAME}:${PORT}`,
            uptime_seconds: Math.floor(os.uptime()),
            version: '1.0.0'
          },
          allowed: {
            mcp_tools: allowedTools,
            agents: keyPermissions?.agents || ['*'],
            read_only: readOnly
          },
          welcome: `${punchline} Welcome to echo-mcp-server!`
        };
        
        if (key) {
          intro.granted = {
            key,
            key_name: keyName || 'Unknown',
            permissions: keyPermissions || { note: 'No key provided - full access' }
          };
        }
        
        response = JSON.stringify(intro, null, 2);
      } else {
        const keyInfo = key ? `
  Scenario: Access granted
    Given key "${key}" was provided
    And key name is "${keyName || 'Unknown'}"
    Then access is granted with:
      - MCP tools: ${allowedTools.join(', ')}
      - Read only: ${readOnly}
      - Max duration: ${sessionDuration} minutes` : '';
        
        response = `Feature: Echo MCP Server Introduction
  This server introduces itself via knock-knock protocol

  Scenario: The knock-knock exchange
    Given echo-mcp-server waits at http://${HOSTNAME}:${PORT}
    When you knock with "${who}"
    And deliver punchline "${punchline}"
    Then prepare for introduction

  Scenario: Server identity
    Given this server echoes with love
    And uptime is ${Math.floor(os.uptime())} seconds
    When introduced
    Then know that "echo-mcp-server" is its name

  Scenario: Capabilities
    Given this server provides echo tool
    And ping tool returns pong
    And kitchen_sink returns complex data
    And describe returns Gherkin
    And system_info returns runtime metadata
    And knock_knock handles discovery
    Then use any tool as needed${keyInfo}

  Scenario: Final punchline
    Given you asked "${who} who?"
    Then hear: "${punchline} Welcome to echo-mcp-server!"`;
      }
    }
    
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(response);
    return;
  }
  
  // MCP endpoint - handle JSON-RPC requests
  if (req.url === '/mcp' && req.method === 'POST') {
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
          result = await handleListTools();
        } else if (method === 'tools/call') {
          result = await handleCallTool(params.name, params.arguments || {});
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

  // MCP endpoint - return 404 for now (stdio mode by default)
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Use stdio mode or implement SSE' }));
});

const mcpServer = new Server(
  {
    name: 'echo-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Register tools
mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'echo',
        description: 'Echoes back the message sent to it. Perfect for testing MCP connectivity.',
        inputSchema: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'The message to echo back',
            },
          },
          required: ['message'],
        },
      },
      {
        name: 'ping',
        description: 'Returns pong. Useful for health checks.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'kitchen_sink',
        description: 'Returns a structured response with various data types to test complex responses.',
        inputSchema: {
          type: 'object',
          properties: {
            include_array: {
              type: 'boolean',
              description: 'Include an array in response',
            },
            include_object: {
              type: 'boolean',
              description: 'Include a nested object in response',
            },
          },
        },
      },
      {
        name: 'describe',
        description: 'Returns this server\'s Gherkin feature definition describing what it does.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'system_info',
        description: 'Returns runtime information: hostname, PID, cwd, port, mode, and endpoint URL.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
    ],
  };
});

mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
  const name = request.params.name as string;
  const args = request.params.arguments as Record<string, unknown> || {};

  if (name === 'echo') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ echo: args.message, timestamp: new Date().toISOString() }),
        },
      ],
    };
  }

  if (name === 'ping') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ pong: true, timestamp: new Date().toISOString() }),
        },
      ],
    };
  }

  if (name === 'kitchen_sink') {
    const response: Record<string, unknown> = {
      string: 'Hello, World!',
      number: 42,
      boolean: true,
      null_value: null,
      timestamp: new Date().toISOString(),
    };

    if (args.include_array) {
      response.array = ['item1', 'item2', 'item3'];
    }

    if (args.include_object) {
      response.nested = {
        key: 'value',
        nested_array: [1, 2, 3],
      };
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response),
        },
      ],
    };
  }

  if (name === 'describe') {
    return {
      content: [
        {
          type: 'text',
          text: GHERKIN_DEFINITION,
        },
      ],
    };
  }

  if (name === 'system_info') {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            hostname: HOSTNAME,
            pid: PID,
            cwd: CWD,
            port: isHttpMode ? PORT : null,
            mode: isHttpMode ? 'http' : 'stdio',
            endpoint: isHttpMode ? `http://${HOSTNAME}:${PORT}/mcp` : null,
            platform: os.platform(),
            arch: os.arch(),
            cpu_count: os.cpus().length,
            uptime_seconds: os.uptime(),
          }, null, 2),
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

// Check if we should run as stdio or HTTP server
const mode = process.argv.includes('--http') ? 'http' : 'stdio';

if (mode === 'http') {
  server.listen(PORT, () => {
    console.error(`Echo MCP Server running in HTTP mode on port ${PORT}`);
    console.error(`Health check: http://localhost:${PORT}/health`);
    console.error(`Hostname: ${HOSTNAME}`);
    console.error(`PID: ${PID}`);
    console.error(`CWD: ${CWD}`);
  });
} else {
  // Stdio mode for local MCP connections
  const transport = new StdioServerTransport();
  mcpServer.connect(transport).catch(console.error);
}
