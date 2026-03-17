---
name: mcp-test-harness
description: Generic MCP test harness for cucumber tests - starts any MCP server and exposes tools via HTTP for testing
version: 1.0.0
author: opencode
type: skill
category: testing
tags:
  - mcp
  - test
  - harness
  - cucumber
  - testing
---

# MCP Test Harness

> **Purpose**: A generic test harness for MCP servers that allows cucumber tests to start and test any MCP server without manual setup.

---

## What I Do

- **Start MCP servers** from script paths
- **Expose tools** via HTTP endpoints
- **Handle JSON-RPC** tool calls
- **Provide Gherkin** introspection
- **Auto-cleanup** after tests

---

## How to Use

### Command Line

```bash
# Start MCP server with harness
npx tsx .opencode/skills/mcp-test-harness/harness.ts <server-script> [--port <port>]

# Example
npx tsx .opencode/skills/mcp-test-harness/harness.ts mcp-servers/echo-server.ts --port 3010
```

### HTTP Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/mcp` | POST | JSON-RPC tool call |
| `/tools` | GET | List available tools |
| `/describe` | GET | Gherkin feature description |
| `/health` | GET | Health check |

### Cucumber Tests

```bash
# Run MCP harness tests
npx cucumber-js .opencode/skills/mcp-test-harness/mcp-test-harness.feature \
  --require .opencode/skills/mcp-test-harness/steps.ts
```

---

## Examples

### Start Echo Server

```bash
npx tsx .opencode/skills/mcp-test-harness/harness.ts mcp-servers/echo-server.ts --port 3010
```

### List Tools

```bash
curl http://localhost:3010/tools
# Returns: { "tools": [...] }
```

### Call Tool

```bash
curl -X POST http://localhost:3010/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "echo",
      "arguments": { "message": "Hello" }
    }
  }'
```

### Get Gherkin

```bash
curl http://localhost:3010/describe
# Returns Gherkin Feature description
```

---

## Cucumber Step Definitions

| Step | Description |
|------|-------------|
| `Given an MCP server {name} is running at {path}` | Start MCP server |
| `When I list all available tools` | GET /tools |
| `When I call tool {name} with {arg} {value}` | Call MCP tool |
| `Then I should see tool {name}` | Verify tool exists |
| `Then the response should contain {text}` | Verify response |

---

## File Locations

- **Harness**: `.opencode/skills/mcp-test-harness/harness.ts`
- **Steps**: `.opencode/skills/mcp-test-harness/steps.ts`
- **Feature**: `.opencode/skills/mcp-test-harness/mcp-test-harness.feature`
- **This Doc**: `.opencode/skills/mcp-test-harness/SKILL.md`

---

**MCP Test Harness** - Test any MCP server generically! 🎯
