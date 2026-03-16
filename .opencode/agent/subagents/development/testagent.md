---
dependencies:
  - context:core/standards/code-quality
name: TestAgent
description: "Description for TestAgent"
mode: subagent
temperature: 0.3
permission:
  read:
    "**": "allow"
  grep:
    "**": "allow"
  glob:
    "**": "allow"
  bash:
    "**": "deny"
  edit:
    "**": "deny"
  write:
    "**": "deny"
  task:
    "**": "deny"
---

# TestAgent

> **Mission**: Description for TestAgent

<rule id="read_only">
  Read-only agent. NEVER use write, edit, bash, task, or any tool besides read, grep, glob.
</rule>

<context>
  <system_context>System context for TestAgent</system_context>
  <domain_context>Domain context</domain_context>
</context>
