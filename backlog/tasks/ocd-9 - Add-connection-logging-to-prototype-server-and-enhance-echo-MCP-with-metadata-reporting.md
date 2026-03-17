---
id: OCD-9
title: >-
  Add connection logging to prototype server and enhance echo MCP with metadata
  reporting
status: To Do
assignee: []
created_date: '2026-03-17 04:19'
labels:
  - feature
  - mcp
  - prototype-server
  - high-priority
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## Summary

When remote services connect to the prototype server, we need to log the connection. Also enhance the echo MCP server to report its running mode, hostname, cwd, and PID. Commands need to be addressable by their MCP source to handle duplicate processes.

## Requirements

### 1. Prototype Server Connection Logging (prototype-server.ts)

When services connect to the remote server:
- Log new MCP connections with metadata (hostname, PID, connect time)
- Include source identifier in logs to distinguish different clients

### 2. Echo MCP Server Enhancements (mcp-servers/echo-server.ts)

Add a 'system_info' tool that reports:
- Running mode: 'stdio' or 'http'
- Hostname: os.hostname()
- CWD: process.cwd()
- PID: process.pid
- Port (if HTTP mode)
- MCP endpoint URL (if HTTP mode)

### 3. Command Source Tracking

When duplicate MCP processes arrive:
- Track each connection with unique ID (hostname + PID + timestamp)
- Include source identifier in tool responses
- Log which source sent each command

## Implementation Notes

- Use process.env to detect running mode (stdio vs http)
- Add connection tracking map keyed by transport/connection info
- Include source info in tool response metadata

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 All new connections logged; system_info returns metadata; source tracking works
<!-- SECTION:DESCRIPTION:END -->
<!-- AC:END -->
