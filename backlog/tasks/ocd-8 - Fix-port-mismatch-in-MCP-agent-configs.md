---
id: OCD-8
title: Fix port mismatch in MCP agent configs
status: To Do
assignee: []
created_date: '2026-03-17 03:58'
updated_date: '2026-03-17 04:00'
labels:
  - bug
  - high-priority
  - mcp
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Agent configs point to port 3001 but echo-server.ts defaults to 3000. Need to add --port 3001 to MCP command OR change agent URLs to 3000. Also remove mock MCP configs from agent YAML files (coder-agent.md, test-engineer.md, reviewer.md, build-agent.md) and .opencode/config.json. Leave placeholder template in agent YAML for adding real MCP servers. Document real MCP server setup in .opencode/docs/mcp-setup.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Port alignment verified - health checks pass
<!-- AC:END -->
