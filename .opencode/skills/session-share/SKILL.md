---
name: session-share
description: Generate shareable session join links. Use to share a session with team members or connect to an existing session via join ID.
version: 1.0.0
author: opencode
type: skill
category: collaboration
tags:
  - session
  - share
  - join
  - collaboration
  - connection
---

# Session Share

> **Purpose**: Generate shareable links for OpenCode sessions. Share session IDs with team members so they can join your session.

---

## What I Do

- **Generate join links** - Create shareable URLs for sessions
- **List available sessions** - Show all sessions that can be joined
- **Provide join commands** - Show exact CLI commands to connect

---

## How to Use Me

```bash
# Share the most recent session
bash .opencode/skills/session-share/share.sh

# Share with custom server URL
bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000

# Share a specific session
bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000 sess_001
```

---

## Commands

| Command | Description |
|---------|-------------|
| `share [server-url] [session-id]` | Generate join link for a session |

---

## Examples

### Share Most Recent Session

```bash
$ bash .opencode/skills/session-share/share.sh

=== Share Session ===

Session: Frontend Feature Development
Session ID: sess_001
Project: frontend-react

--- Join Commands ---

To join this session from another machine:

  # Using the join ID directly:
  ./cli.sh --url http://192.168.1.30:7000 --session sess_001

  # Or with short flags:
  ./cli.sh --url http://192.168.1.30:7000 -s sess_001

--- Quick Share Link ---

  http://192.168.1.30:7000/join/sess_001
```

### Share to Local Server

```bash
$ bash .opencode/skills/session-share/share.sh http://localhost:7015

Session: Development Work
Session ID: dev_session_123

Join command:
  ./cli.sh --port 7015 --session dev_session_123
```

### Share Specific Session

```bash
$ bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000 sess_002

Session: Backend API Debugging
Session ID: sess_002

Join command:
  ./cli.sh --url http://192.168.1.30:7000 --session sess_002
```

---

## Structured Output

```json
{
  "command": "share",
  "session": {
    "id": "sess_001",
    "title": "Frontend Feature Development",
    "project": "frontend-react"
  },
  "server_url": "http://192.168.1.30:7000",
  "join_command": "./cli.sh --url http://192.168.1.30:7000 --session sess_001",
  "join_link": "http://192.168.1.30:7000/join/sess_001"
}
```

---

## Use Cases

### 1. Pair Programming

```bash
# Host generates share link
bash .opencode/skills/session-share/share.sh

# Participant joins
./cli.sh --url http://192.168.1.30:7000 --session sess_001
```

### 2. Code Review

```bash
# Share session for live code review
bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000
```

### 3. Debugging Assistance

```bash
# Share debugging session with team lead
bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000 sess_003
```

---

## Integration

This skill is pre-approved - agents can use it without asking for permission.

### With Prototype Server

The prototype server also has a built-in share command:

```bash
# Share session via prototype server
npx tsx prototype-server.ts share

# With custom server URL
npx tsx prototype-server.ts share http://your-server:7000
```

Local launcher port defaults are centralized in `src/port-config.json`, so examples should follow those values.

---

## How Join Works

1. **Host** starts a session via prototype server or CLI
2. **Session ID** is generated (e.g., `sess_001`)
3. **Host** runs `share` to get join link/command
4. **Participant** runs the CLI command with session ID
5. **Both** see the same context and can collaborate

---

## Troubleshooting

### "No sessions found"

Start a prototype server first:
```bash
npx tsx prototype-server.ts dev
```

### "Session not found"

Verify the session ID exists:
```bash
bash .opencode/skills/session-share/share.sh http://192.168.1.30:7000
```

### "Connection refused"

Check the server is running and accessible:
```bash
curl http://192.168.1.30:7000/health
```

---

## File Locations

- **Skill**: `.opencode/skills/session-share/`
- **Script**: `.opencode/skills/session-share/share.sh`
- **This Doc**: `.opencode/skills/session-share/SKILL.md`

---

**Session Share** - Share your session, collaborate in real-time!
