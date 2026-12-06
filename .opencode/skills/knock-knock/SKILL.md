---
name: knock-knock
description: Remote discovery via knock-knock joke protocol - introduces remotes in Gherkin or JSON format with session-ready join links
version: 1.0.0
author: opencode
type: skill
category: collaboration
tags:
  - knock-knock
  - discovery
  - remote
  - introduction
  - joke
  - session
  - collaboration
---

# Knock-Knock Skill

> **Purpose**: Discover and introduce remote OpenCode servers via a playful knock-knock joke protocol. The remote responds with its identity, capabilities, and session-ready join links in Gherkin or JSON format.

---

## What I Do

- **Initiate knock-knock** - Start a playful discovery exchange with a remote
- **Complete the joke** - Progress through the joke to receive introduction
- **Receive intro** - Get remote's identity, capabilities, and resources
- **Session ready** - Receive a join link to connect to the remote

---

## The Protocol

The knock-knock protocol has 3 steps:

```
Client:  (knocks)
Remote:  "Who's there?"

Client:  "Session link"
Remote:  "Session link who?"

Client:  "Link-edy link link!"
Remote:  [Introduces itself in Gherkin or JSON]
```

---

## How to Use Me

### Basic Usage (Prototype Server)

```bash
# Knock on a remote server
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000

# With JSON format
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 json

# With callback URL (remote POSTs response to your server)
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 gherkin http://localhost:7000
```

### Using the MCP Tool (Echo Server)

```bash
# Start echo MCP server
bash .opencode/skills/mcp-service/start.sh echo --port 3005 --http

# Call knock_knock tool via MCP
curl -X POST http://localhost:3005/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"knock_knock","arguments":{"who":"Remote","punchline":"Remote who? Right here!"}}}'
```

### Direct HTTP Endpoint

```bash
# Step 1: Initiate knock
curl "http://localhost:7000/knock-knock"
# Response: "Who's there?"

# Step 2: Respond with "who"
curl "http://localhost:7000/knock-knock?who=Session+link"
# Response: "Session link who?"

# Step 3: Complete with punchline
curl "http://localhost:7000/knock-knock?who=Session+link&punchline=Link-edy+link+link"
# Response: Gherkin introduction
```

---

## Commands

| Command | Description |
|---------|-------------|
| `knock.sh <remote-url> [format] [callback-url]` | Perform knock-knock discovery |

### Arguments

| Argument | Description | Default |
|----------|-------------|---------|
| `remote-url` | URL of the remote server | `http://localhost:7000` |
| `format` | Response format: `gherkin` or `json` | `gherkin` |
| `callback-url` | URL for remote to POST response | (none) |

---

## The Puns

Here are the 20 knock-knock jokes this skill knows:

| # | Setup | Punchline |
|---|-------|-----------|
| 1 | Session link | Link-edy link link! |
| 2 | Remote | Remote who? No, I'm right here! |
| 3 | Server | Server who? Ser-very nice to meet you! |
| 4 | Port | Port who? I thought you said party! |
| 5 | MCP | MCP who? M-C-Pawesome to introduce myself! |
| 6 | Join | Join who? I'm already one with the network! |
| 7 | Link | Link who? Link in the chain of servers! |
| 8 | Client | Client who? Cli-ently listening at your service! |
| 9 | API | API who? Appy to meet you! |
| 10 | HTTP | HTTP who? HT-TP? That's HTTP-terrible! |
| 11 | Socket | Socket who? So quick, I can't socket to that! |
| 12 | JSON | JSON who? JS-On and on about formats! |
| 13 | Gherkin | Gherkin who? I'm pickled with excitement! |
| 14 | Skill | Skill who? Skilled at introductions! |
| 15 | Registry | Registry who? Reg-is-tered to knock! |
| 16 | Browser | Browser who? Brows-ing for connections! |
| 17 | Config | Config who? Con-fig-uring my intro! |
| 18 | Project | Project who? Pro-jected to be awesome! |
| 19 | Uptime | Uptime who? Up-time for jokes! |
| 20 | Ping | Ping who? Pong? Just pong-ing by! |

---

## Examples

### Example 1: Basic Gherkin Introduction

```bash
$ bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000

Knock knock
Who's there?
Session link
Session link who?

Feature: Remote Self-Introduction
  This remote introduces itself with pride

  Scenario: Remote identity
    Given this remote runs with love
    And uptime is 42 seconds
    When introduced
    Then know that "dev-server" is its name

  Scenario: Capabilities
    Given MCP tool support is enabled
    And session sharing works
    Then collaboration awaits you

  Scenario: Final punchline
    Given you asked "Session link who?"
    Then hear: "Link-edy link link! Welcome to dev-server!"
```

### Example 2: JSON Introduction

```bash
$ bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 json

Knock knock
Who's there?
Session link
Session link who?

{
  "knock": {
    "setup": "Session link",
    "punchline": "Link-edy link link!"
  },
  "remote": {
    "name": "dev-server",
    "url": "http://192.168.1.30:7000",
    "uptime_seconds": 42,
    "version": "1.0.0"
  },
  "resources": {
    "sessions": 3,
    "projects": 5
  },
  "capabilities": ["mcp", "sessions", "join", "skills", "share"],
  "welcome": "Link-edy link link! Welcome to dev-server!"
}
```

### Example 3: With Session Ready

```bash
$ curl "http://localhost:7000/knock-knock?who=Session+link&punchline=Link-edy+link+link&session=sess_123"

Feature: Remote Self-Introduction
  ...

  Scenario: Session ready
    Given session "sess_123" is provided
    Then session is ready at http://localhost:7000/join/sess_123
```

---

## Query Parameters

| Parameter | Alias | Description | Required |
|-----------|-------|-------------|----------|
| `callback-url` | `callbackUrl` | URL for remote to POST response | No |
| `who` | - | The "who's there?" response | No |
| `punchline` | - | The joke punchline | No |
| `session` | - | Session ID to create/share | No |
| `format` | - | Response format: `gherkin` or `json` | No |
| `key` | - | API key for authentication | No |

---

## API Keys (Access Control)

The knock-knock protocol supports API key-based access control. The door (remote server) stores keys that grant specific permissions to requestors.

### Default Keys

Both the prototype server and echo MCP server come with default keys:

| Key | Name | Permissions |
|-----|------|-------------|
| `default-key` | Default Access | Full access: all MCP tools, all agents, read/write |
| `readonly-key` | Read Only Access | Limited: echo only, no agents, read-only |

### Permission Structure

```json
{
  "key-name": {
    "name": "Key Display Name",
    "permissions": {
      "mcp_tools": ["echo", "ping"] or ["*"] for all,
      "agents": ["coder"] or ["*"] for all,
      "session": {
        "max_active": 5,
        "duration_minutes": 480
      },
      "read_only": true or false
    }
  }
}
```

### Using Keys

```bash
# With default key (full access)
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 gherkin "" default-key

# With readonly key
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.30:7000 gherkin "" readonly-key
```

### Custom Keys (Prototype Server)

Add custom keys to `.opencode/config.json`:

```json
{
  "knock_knock_keys": {
    "prod-debug-key": {
      "name": "Production Debug",
      "permissions": {
        "mcp_tools": ["echo", "ping", "system_info"],
        "agents": ["reviewer"],
        "session": { "max_active": 1, "duration_minutes": 60 },
        "read_only": false
      }
    },
    "viewer-key": {
      "name": "Read Only Viewer",
      "permissions": {
        "mcp_tools": ["echo"],
        "agents": [],
        "read_only": true
      }
    }
  }
}
```

### Custom Keys (Echo MCP Server)

Pass keys via command line:

```bash
# Start with custom key
npx tsx mcp-servers/echo-server.ts --http --port 3005 --key debug:echo,ping:true
# Format: --key <name>:<tools>:<readonly>
```

### Key Response

When a valid key is provided, the response includes granted permissions:

```json
{
  "knock": { "setup": "Session link", "punchline": "Link-edy link link!" },
  "remote": { "name": "dev-server", "url": "http://192.168.1.30:7000" },
  "allowed": {
    "mcp_tools": ["echo", "ping"],
    "agents": ["reviewer"],
    "read_only": false
  },
  "granted": {
    "key": "prod-debug-key",
    "key_name": "Production Debug",
    "permissions": { ... }
  }
}
```

---

## Response Flow

```
┌──────────┐                              ┌──────────────┐
│  Client  │                              │    Remote    │
└──────────┘                              └──────────────┘
      │                                        │
      │  GET /knock-knock?callback-url=...    │
      │──────────────────────────────────────>│
      │                                        │
      │  "Who's there?"                       │
      │<──────────────────────────────────────│
      │                                        │
      │  GET /knock-knock?who=Session+link    │
      │  &callback-url=...                    │
      │──────────────────────────────────────>│
      │                                        │
      │  "Session link who?"                  │
      │<──────────────────────────────────────│
      │                                        │
      │  GET /knock-knock?who=Session+link   │
      │  &punchline=Link-edy+link+link       │
      │  &session=sess_123&format=gherkin    │
      │  &callback-url=...                    │
      │──────────────────────────────────────>│
      │                                        │
      │  [Full Gherkin/JSON intro]            │
      │<──────────────────────────────────────│
      │                                        │
      │  [POST to callback-url if provided]   │
      │──────────────────────────────────────>│
```

---

## Use Cases

### 1. Discover New Remote

```bash
# Learn about a new remote server
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.50:7000
```

### 2. Verify Remote Capabilities

```bash
# Check what a remote can do
bash .opencode/skills/knock-knock/knock.sh http://192.168.1.50:7000 json
```

### 3. Get Session Ready Link

```bash
# Get a session link to share
curl "http://localhost:7000/knock-knock?who=Session+link&punchline=Link-edy+link+link&session=my_session"
```

### 4. MCP Tool Discovery

```bash
# Use MCP to discover echo server capabilities
curl -X POST http://localhost:3005/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"knock_knock","arguments":{"who":"Echo","punchline":"Echo who? Echo-server at your service!"}}}'
```

---

## Integration

### With Prototype Server

The prototype server has a built-in `/knock-knock` endpoint:

```bash
npx tsx prototype-server.ts dev
# Server starts on port 7015

# Then knock:
curl http://localhost:7015/knock-knock
```

### With Echo MCP Server

The echo MCP server also supports knock-knock:

```bash
# Start echo server
bash .opencode/skills/mcp-service/start.sh echo --port 3005 --http

# Knock via HTTP
curl http://localhost:3005/knock-knock

# Knock via MCP tool
# (see examples above)
```

---

## File Locations

- **Skill**: `.opencode/skills/knock-knock/`
- **Script**: `.opencode/skills/knock-knock/knock.sh`
- **Tests**: `.opencode/skills/knock-knock/test/`
- **This Doc**: `.opencode/skills/knock-knock/SKILL.md`

---

**Knock knock!** - Who's there? **You got it!** 🎉

(End of file - total 312 lines)
