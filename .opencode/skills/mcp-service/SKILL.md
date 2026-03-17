---
name: mcp-service
description: Manage MCP services - start, stop, restart, enable, disable, and check status. Use for debugging MCP connections and managing local/remote MCP servers.
version: 1.0.0
author: opencode
type: skill
category: development
tags:
  - mcp
  - services
  - debugging
  - process
  - management
---

# MCP Service Manager

> **Purpose**: Start, stop, restart, enable, disable, and check status of MCP services. Essential for debugging MCP connection issues.

---

## What I Do

- **Start MCP services** - Launch MCP servers (stdio or HTTP mode)
- **Stop MCP services** - Kill running MCP processes
- **Restart services** - Stop and start again (useful for debugging)
- **Check status** - See if a service is running, its PID, port
- **Enable/Disable** - Toggle MCP config in agents or globally
- **Health checks** - Verify MCP endpoint responsiveness

---

## How to Use Me

### Quick Start

```bash
# Start an MCP echo server on a specific port
bash .opencode/skills/mcp-service/start.sh echo --port 3005 --http

# Stop an MCP service by name
bash .opencode/skills/mcp-service/stop.sh echo

# Check if an MCP service is running
bash .opencode/skills/mcp-service/status.sh echo

# Restart an MCP service
bash .opencode/skills/mcp-service/restart.sh echo --port 3005

# List all MCP processes
bash .opencode/skills/mcp-service/list.sh

# Enable/disable MCP in agent config
bash .opencode/skills/mcp-service/toggle.sh coder-agent enable
bash .opencode/skills/mcp-service/toggle.sh coder-agent disable

# Health check an MCP endpoint
bash .opencode/skills/mcp-service/health.sh http://localhost:3005/health
```

---

## Commands

| Command | Description |
|---------|-------------|
| `start <name> [options]` | Start an MCP service |
| `stop <name>` | Stop an MCP service by name |
| `restart <name> [options]` | Restart an MCP service |
| `status <name>` | Check if service is running |
| `list` | List all running MCP processes |
| `toggle <agent> enable\|disable` | Enable/disable MCP in agent config |
| `health <url>` | Health check an MCP endpoint |
| `logs <name>` | Tail logs for an MCP service |

---

## Examples

### Start Echo MCP Server (HTTP Mode)

```bash
$ bash .opencode/skills/mcp-service/start.sh echo --port 3005 --http

{
  "command": "start",
  "service": "echo",
  "status": "started",
  "pid": 12345,
  "port": 3005,
  "mode": "http",
  "endpoint": "http://localhost:3005/mcp",
  "health": "http://localhost:3005/health"
}
```

### Stop MCP Service

```bash
$ bash .opencode/skills/mcp-service/stop.sh echo

{
  "command": "stop",
  "service": "echo",
  "status": "stopped",
  "pid": 12345
}
```

### Check Service Status

```bash
$ bash .opencode/skills/mcp-service/status.sh echo

{
  "command": "status",
  "service": "echo",
  "running": true,
  "pid": 12345,
  "port": 3005,
  "mode": "http",
  "uptime_seconds": 120
}
```

### Restart for Debugging

```bash
$ bash .opencode/skills/mcp-service/restart.sh echo --port 3006

{
  "command": "restart",
  "service": "echo",
  "previous_pid": 12345,
  "new_pid": 12400,
  "status": "restarted"
}
```

### Health Check

```bash
$ bash .opencode/skills/mcp-service/health.sh http://localhost:3005/health

{
  "command": "health",
  "url": "http://localhost:3005/health",
  "status": "ok",
  "response_time_ms": 12,
  "server": "echo-mcp",
  "mode": "http"
}
```

### Toggle Agent MCP Config

```bash
$ bash .opencode/skills/mcp-service/toggle.sh coder-agent disable

{
  "command": "toggle",
  "agent": "coder-agent",
  "enabled": false,
  "config_updated": true
}
```

---

## MCP Server Types

### Local (Stdio)

```bash
# Start in stdio mode (for local connections)
bash .opencode/skills/mcp-service/start.sh my-mcp --stdio
```

### Local (HTTP)

```bash
# Start in HTTP mode (for remote connections)
bash .opencode/skills/mcp-service/start.sh my-mcp --http --port 3001
```

### Remote

```bash
# Register a remote MCP endpoint
bash .opencode/skills/mcp-service/register-remote.sh my-remote http://remote-host:3001/mcp
```

---

## Debugging Workflow

### 1. Service Won't Connect

```bash
# Check if service is running
bash .opencode/skills/mcp-service/status.sh <service>

# If not running, start it
bash .opencode/skills/mcp-service/start.sh <service> --http --port 3005

# Check health
bash .opencode/skills/mcp-service/health.sh http://localhost:3005/health
```

### 2. Service Crashes Repeatedly

```bash
# Restart with logging
bash .opencode/skills/mcp-service/restart.sh <service> --http --port 3005 --debug

# Check logs
bash .opencode/skills/mcp-service/logs.sh <service>
```

### 3. Port Conflicts

```bash
# Find which process is using the port
lsof -i :3005

# Use different port
bash .opencode/skills/mcp-service/start.sh <service> --http --port 3006
```

---

## Structured Output Format

All commands return JSON:

```json
{
  "command": "start|stop|status|restart|health|toggle",
  "service": "service-name",
  "status": "started|stopped|running|stopped|ok|error",
  "pid": 12345,
  "port": 3005,
  "timestamp": "ISO-8601"
}
```

---

## Configuration

MCP services are tracked in `.opencode/config.json` under `mcp.servers`.

Service definitions can include:
- `name` - Service identifier
- `type` - `local` or `remote`
- `command` - Launch command (for local)
- `url` - Endpoint URL (for remote)
- `health` - Health check URL
- `enabled` - Whether currently enabled

---

## Common Use Cases

### 1. Debug MCP Connection Issues

```bash
# Start fresh
bash .opencode/skills/mcp-service/restart.sh my-mcp --http --port 3005

# Verify health
bash .opencode/skills/mcp-service/health.sh http://localhost:3005/health
```

### 2. Toggle MCP for Specific Agent

```bash
# Disable MCP for testing
bash .opencode/skills/mcp-service/toggle.sh test-engineer disable

# Re-enable when done
bash .opencode/skills/mcp-service/toggle.sh test-engineer enable
```

### 3. Multiple MCP Instances

```bash
# Start multiple echo servers on different ports
bash .opencode/skills/mcp-service/start.sh echo-1 --http --port 3001
bash .opencode/skills/mcp-service/start.sh echo-2 --http --port 3002

# List all
bash .opencode/skills/mcp-service/list.sh
```

---

## Integration

This skill is useful for:
- **Debugging** - Start/stop/restart MCP services during development
- **Testing** - Verify MCP connections work after changes
- **Toggling** - Enable/disable MCP for specific agents
- **Health monitoring** - Check if MCP endpoints are responding

---

## Troubleshooting

### "Port already in use"
Another process is using that port. Either stop the other service or use a different port.

### "Service started but health check fails"
The service may have started but not fully initialized. Wait a moment and retry health check.

### "Cannot find service"
The service may not be registered. Use `start.sh` to create a new service instance.

### "Permission denied"
Check that the MCP server script is executable and you have permissions to bind to the port.

---

## File Locations

- **Skill**: `.opencode/skills/mcp-service/`
- **Scripts**: `.opencode/skills/mcp-service/*.sh`
- **Config**: `.opencode/config.json`
- **This Doc**: `.opencode/skills/mcp-service/SKILL.md`

---

**MCP Service Manager** - Control your MCP services with ease!
