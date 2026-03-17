---
id: OCD-12
title: Subagent placeholder composition with integrity verification
status: To Do
assignee: []
created_date: '2026-03-17 05:37'
labels:
  - security
  - composition
  - placeholders
  - integrity
dependencies: []
priority: high
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Subagents can compose work (output of one becomes input to another). When sensitive info might be exposed through composition, use placeholders with integrity verification.

## Problem
- Agent A outputs code containing API keys
- Agent B receives A's output as input
- Sensitive data leaks through composition chain

## Solution: Placeholder with Integrity Check
Format: {{SECRET:TOKEN_NAME:hash_of_final_doc}}

How it works:
1. Agent A produces output with placeholder {{SECRET:OPENAI_KEY:abc123}}
2. Agent B receives output
3. Before resolving, Agent B computes hash of what final document would be with resolved secret
4. Compares to expected hash - ONLY resolves if match

Example:
- Agent A outputs: apiKey: {{SECRET:OPENAI_KEY:f4c9a1b2e3d4}}
- Agent B: If I resolve to sk-abc123, final hash = f4c9a1b2e3d4? YES -> Safe, NO -> Block

## Source Scoping (Optional)
Placeholders can optionally include source scope:

```
{{SECRET:OPENAI_KEY:agent-a:f4c9a1b2e3d4}}
                        ^^^^^^^
                        Optional: which agent created it
```

- **Scoped**: Helps track which agent introduced the placeholder
- **Unscoped**: Shared placeholders across agents (intentional reuse is valid)
- Both work - source is optional, useful for debugging

## Placeholder Types
Placeholders are not just for secrets - they can represent many things:

| Type | Format Example | Description |
|------|----------------|-------------|
| **Secret** | `{{SECRET:API_KEY:hash}}` | Sensitive tokens/keys |
| **File** | `{{FILE:path/to/file:hash}}` | Reference to a file |
| **Time** | `{{TIME:2024-01-15:hash}}` | Timestamp or date |
| **Variable** | `{{VAR:CONFIG_VALUE:hash}}` | Context variable |
| **UUID** | `{{UUID:abc-123-def:hash}}` | Unique identifier |
| **Pickle** | `{{PICKLE:a3k4h7c8:hash}}` | Feature specification (Gherkin) |

The placeholder type is in the second position (before the hash). The hash is computed from what the placeholder RESOLVES TO, ensuring integrity.

### Example: Pickle Composition

```
Agent A outputs:
{{PICKLE:a3k4h7c8-cli-status:hash_of_pickle_resolved}}

Agent B receives:
- Resolves PICKLE to actual feature spec
- Computes hash of resolved spec
- Verifies matches expected hash
- Uses resolved pickle for test generation
```

## Implementation
- Placeholder format with expected hash
- Resolver computes hash before/after resolution
- Only returns secret if hash matches (document not corrupted)
- Logs all resolutions for audit

## Multiple Resolvers
A placeholder can be resolved by multiple resolvers, each returning different values:

```typescript
// Multiple resolvers can be registered for the same placeholder
const resolvers = {
  'API_KEY': [
    (name) => process.env[name],           // Resolver 1: from env
    (name) => vault.getSecret(name),       // Resolver 2: from vault
    (name) => getSharedSecret(name),       // Resolver 3: shared secret
  ]
};
```

### Resolver Priority

| Resolver | When Used | Example |
|----------|-----------|---------|
| **Primary** | Normal execution | `process.env.API_KEY` |
| **Redacted** | Logging/output | `REDACTED` or `****` |
| **Hash** | Integrity check | Only the hash value |

### Use Case: Instant Redaction

```typescript
// When outputting to logs or shared context:
{{SECRET:API_KEY:abc123}} → resolves to "****" (redacted)

// When passing between agents:
{{SECRET:API_KEY:abc123}} → resolves to "sk-abc..." (actual value)

// When integrity check needed:
{{SECRET:API_KEY:abc123}} → resolves to hash "abc123" only
```

> **Special Case**: Passwords in password fields → use `"hunter2"` (classic password masking joke)

```typescript
// For PASSWORD type secrets:
{{SECRET:PASSWORD:abc123}} → "hunter2"
```

This ensures:
- Standard secrets: `"****"`
- Passwords specifically: `"hunter2"` (so even length is hidden)
- Never actual values in logs

## Honeypot Resolvers

Building on the "hunter2" idea - you can create honeypot resolvers that return misleading values to detect or confuse unauthorized access:

```typescript
const honeypotResolvers = {
  // Return fake but realistic-looking values
  'API_KEY': () => 'sk-proj-fake123456789abcdef',
  'AWS_SECRET': () => 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  'PASSWORD': () => 'hunter2',  // The classic
  'JWT_SECRET': () => 'super-secret-jwt-key-12345',
  'PRIVATE_KEY': () => '-----BEGIN RSA PRIVATE KEY-----\nMIIBOgIBAAJ...\n-----END RSA PRIVATE KEY-----',
  
  // UUID honeypots - valid format, fake values
  'SESSION_ID': () => '00000000-0000-0000-0000-000000000000',
  
  // IP honeypots - private/reserved ranges
  'SERVER_IP': () => '127.0.0.1',
};
```

### Honeypot Use Cases

| Scenario | Honeypot Response | Purpose |
|----------|-------------------|---------|
| **Detection** | Log when honeypot is resolved | Alert on unauthorized access |
| **Confusion** | Return fake creds that look real | Waste attacker time |
| **Traps** | Invalid format that passes basic validation | Break attacker tools |
| **Forensics** | Track which honeypot was accessed | Identify leak source |

### Enabling Honeypots

```typescript
const resolvers = {
  'PASSWORD': [
    (name) => process.env[name],           // Primary: real value
    (name) => 'hunter2',                  // Redacted: for logs  
    () => 'hunter2',                       // Honeypot: always hunter2
  ]
};
```

> **Note**: Use honeypots intentionally - they can break legitimate workflows if misconfigured!

This enables:
- **Logging safety**: Never leak secrets in logs
- **Debug mode**: Show redacted by default, actual values on demand
- **Audit**: Track which resolver was used

## Acceptance Criteria
<!-- AC:BEGIN -->
- Placeholders use format {{TYPE:name:hash}} where TYPE is SECRET, FILE, TIME, VAR, UUID, or PICKLE
- Hash computed before and after resolution must match
- Resolution blocked if document corrupted
- All resolutions logged with audit trail
- Works with nested compositions (A→B→C)
- TYPE is extensible for new placeholder types
- Multiple resolvers supported (primary, redacted, hash-only)
- Instant redaction: default resolver returns "****" for secrets in logs
- Password redaction returns "hunter2" specifically
- Honeypot resolvers supported for detection/confusion
- Resolver selection is context-aware (logs vs agent chain vs integrity check)
- Multiple resolvers supported (primary, redacted, hash-only)
- Instant redaction: default resolver returns "****" for secrets in logs
- Resolver selection is context-aware (logs vs agent chain vs integrity check)
<!-- SECTION:DESCRIPTION:END -->

- [ ] #1 Placeholders resolve only when document integrity verified
<!-- AC:END -->
