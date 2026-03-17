---
id: DRAFT-2
title: Fix relative path in MCP command
status: To Do
assignee: []
created_date: '2026-03-17 03:58'
labels:
  - medium-priority
  - mcp
dependencies: []
priority: medium
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
MCP command uses relative path mcp-servers/echo-server.ts which may fail if CLI runs from different directory. Consider using absolute path.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Absolute path configured for MCP command
<!-- AC:END -->
