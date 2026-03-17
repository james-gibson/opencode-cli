#!/usr/bin/env node
import { createServer } from 'http';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import os, { cpus, hostname, platform, arch, uptime } from 'node:os';
let PORT = process.env.PORT || 3000;
// Parse CLI arguments
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && i + 1 < args.length) {
        const portArg = args[i + 1];
        if (portArg) {
            PORT = parseInt(portArg, 10);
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
        ],
    };
}
async function handleCallTool(name, args) {
    if (name === 'echo') {
        return { content: [{ type: 'text', text: JSON.stringify({ echo: args.message, timestamp: new Date().toISOString() }) }] };
    }
    if (name === 'ping') {
        return { content: [{ type: 'text', text: JSON.stringify({ pong: true, timestamp: new Date().toISOString() }) }] };
    }
    if (name === 'kitchen_sink') {
        const response = { string: 'Hello, World!', number: 42, boolean: true, null_value: null, timestamp: new Date().toISOString() };
        if (args.include_array)
            response.array = ['item1', 'item2', 'item3'];
        if (args.include_object)
            response.nested = { key: 'value', nested_array: [1, 2, 3] };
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
    throw new Error(`Unknown tool: ${name}`);
}
// Create HTTP server for remote MCP
const server = createServer(async (req, res) => {
    // Health check endpoint
    if (req.url === '/health') {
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
                let result;
                if (method === 'tools/list') {
                    result = await handleListTools();
                }
                else if (method === 'tools/call') {
                    result = await handleCallTool(params.name, params.arguments || {});
                }
                else {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }));
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ jsonrpc: '2.0', id, result }));
            }
            catch (error) {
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
const mcpServer = new Server({
    name: 'echo-mcp-server',
    version: '1.0.0',
}, {
    capabilities: {
        tools: {},
    },
});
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
    const name = request.params.name;
    const args = request.params.arguments || {};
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
        const response = {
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
}
else {
    // Stdio mode for local MCP connections
    const transport = new StdioServerTransport();
    mcpServer.connect(transport).catch(console.error);
}
//# sourceMappingURL=echo-server.js.map