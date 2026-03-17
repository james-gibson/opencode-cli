---
id: OCD-11
title: Enforce security boundary between untrusted sessions and server tokens
status: To Do
assignee: []
created_date: '2026-03-17 05:34'
labels:
  - security
  - isolation
  - token-protection
  - high-priority
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## Problem

When a session is launched from a subfolder (potentially untrusted code), sub-agents get access to the server's live API tokens (OpenAI, etc.). The server should enforce a clear security boundary.

## Requirements

### 1. Token Isolation
- Server tokens (API keys, secrets) must NEVER be exposed to sub-agents
- Sub-agents run in isolated environment
- Environment variables with secrets are stripped before spawning agents

### 2. Clear Line of Responsibility

**Server Responsibilities:**
- Holds all secrets/tokens
- MCP service lifecycle
- Session management
- Registry and config access

**Sub-Agent Responsibilities:**
- Code execution in isolated context
- File operations in project scope only
- MCP tool usage (but not configuration)
- No access to server's secrets

### 3. Implementation Options

Option A: Spawn agents with sanitized env

Option B: Separate process groups
- Run agents in cgroups or containers
- No inheritance of parent environment

Option C: Agent config whitelist
- Only expose specific env vars to agents
- Explicit whitelist, not blacklist

### 4. Configuration-Driven Sessions
- Session launched from untrusted config
- Must NOT inherit server's live tokens
- Could use "read-only" mode for untrusted sessions

### 5. Audit Logging
- Log all agent actions
- Track which session triggered what
- Alert on suspicious access attempts

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Server tokens isolated from agents; clear responsibility boundary enforced
<!-- SECTION:DESCRIPTION:END -->
<!-- AC:END -->
