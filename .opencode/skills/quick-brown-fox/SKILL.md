---
name: quick-brown-fox
description: "Hello world skill demonstrating all placeholder types: SECRET, FILE, TIME, VAR, UUID, PICKLE with primary, redacted, hash, and honeypot resolvers."
version: 1.0.0
author: opencode
type: skill
category: demonstration
tags:
  - placeholder
  - demo
  - honeypot
  - redaction
  - security
---

# Quick Brown Fox - Placeholder Demo

> **Purpose**: Demonstrate all placeholder types with different resolvers. The name references the pangram "the quick brown fox jumps over the lazy dog" - each letter represents a placeholder type!

---

## Placeholder Types (The Fox's Journey)

| Letter | Placeholder | Example | Resolution |
|--------|-------------|---------|------------|
| **Q** | QUICK → SECRET | `{{SECRET:API_KEY:abc123}}` | API token |
| **U** | UP → UUID | `{{UUID:session-123:def456}}` | Unique ID |
| **I** | INTO → FILE | `{{FILE:config.json:ghi789}}` | File path |
| **C** | CLOUDS → TIME | `{{TIME:2024-01-15:jkl012}}` | Timestamp |
| **K** | KNOCKS → VAR | `{{VAR:CONFIG_VALUE:mno345}}` | Variable |

---

## What This Skill Demonstrates

### 1. All Placeholder Types

```typescript
// SECRET - sensitive tokens
{{SECRET:OPENAI_API_KEY:a1b2c3d4}}

// FILE - file references  
{{FILE:/path/to/config.json:e5f6g7h8}}

// TIME - timestamps
{{TIME:2024-01-15:i9j0k1l2}}

// VAR - context variables
{{VAR:USER_NAME:m3n4o5p6}}

// UUID - unique identifiers
{{UUID:request-123:q7r8s9t0}}

// PICKLE - feature specs
{{PICKLE:a3k4h7c8:u1v2w3x4}}
```

### 2. Multiple Resolvers

```typescript
// Primary: real value
{{SECRET:API_KEY:a1b2c3d4}} → "sk-abc123..."

// Redacted: for logs
{{SECRET:API_KEY:a1b2c3d4}} → "****"

// Hash-only: for integrity
{{SECRET:API_KEY:a1b2c3d4}} → "a1b2c3d4"

// Honeypot: for detection
{{SECRET:PASSWORD:a1b2c3d4}} → "hunter2"
```

### 3. Context-Aware Resolution

| Context | Resolver Used | Output |
|---------|---------------|--------|
| Agent→Agent | Primary | Actual value |
| Log output | Redacted | `****` |
| Integrity check | Hash | `abc123` |
| Honeypot triggered | Honeypot | `hunter2` |

---

## How to Use Me

```bash
# Run the demo
bash .opencode/skills/quick-brown-fox/demo.sh

# Run with specific mode
bash .opencode/skills/quick-brown-fox/demo.sh primary     # Show actual values
bash .opencode/skills/quick-brown-fox/demo.sh redacted    # Show redacted
bash .opencode/skills/quick-brown-fox/demo.sh honeypot    # Show honeypots
bash .opencode/skills/quick-brown-fox/demo.sh integrity   # Show hashes
```

---

## Demo Output Examples

### Primary Mode (Actual Values)

```
=== Quick Brown Fox - Primary Resolver ===

🔐 SECRET: OPENAI_API_KEY → sk-4A1b2c3d4e5f6...
📄 FILE: config.json → /Users/james/projects/myapp/config.json
⏰ TIME: build_time → 2024-01-15T10:30:00Z
🔧 VAR: user_name → james
🆔 UUID: session_id → sess_a3k4h7c8d9e0
🥒 PICKLE: cli-status → Feature: CLI status command...
```

### Redacted Mode (For Logs)

```
=== Quick Brown Fox - Redacted ===

🔐 SECRET: OPENAI_API_KEY → ****
📄 FILE: config.json → ****
⏰ TIME: build_time → ****
🔧 VAR: user_name → ****
🆔 UUID: session_id → ****
🥒 PICKLE: cli-status → ****
```

### Honeypot Mode (Detection)

```
=== Quick Brown Fox - Honeypot ===

🔐 SECRET: OPENAI_API_KEY → sk-proj-fake123456789
🔐 SECRET: AWS_SECRET → wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
🔐 SECRET: PASSWORD → hunter2
🔐 SECRET: JWT_SECRET → super-secret-jwt-key-12345
🆔 UUID: SESSION_ID → 00000000-0000-0000-0000-000000000000
```

---

## Implementation

The demo script shows:
1. How placeholders look in different modes
2. Each type resolves appropriately
3. Honeypot triggers are logged
4. Hash integrity verification works

## Testing

- **Automated harness**: `tests/skills/quick-brown-fox.feature` + `tests/skills/quick-brown-fox.steps.ts` cover each resolver mode (primary, redacted, honeypot, integrity).
- **Execution**: `npx cucumber-js tests/skills/quick-brown-fox.feature --require tests/skills/quick-brown-fox.steps.ts` verifies the demo output for every resolver mode.
- **Standards**: These tests satisfy `.opencode/context/core/standards/skill-testing-requirements.md`, ensuring a harness, Gherkin scenarios, and documented coverage for this skill.

---

## Acceptance Criteria Demonstrated

- ✅ All 6 placeholder types (SECRET, FILE, TIME, VAR, UUID, PICKLE)
- ✅ Primary resolver returns actual values
- ✅ Redacted resolver returns "****"
- ✅ Hash resolver returns only hash
- ✅ Honeypot resolver returns fake/hunter2
- ✅ Passwords specifically return "hunter2"

---

## File Locations

- **Skill**: `.opencode/skills/quick-brown-fox/`
- **Demo Script**: `.opencode/skills/quick-brown-fox/demo.sh`
- **This Doc**: `.opencode/skills/quick-brown-fox/SKILL.md`

---

**Quick Brown Fox** - The placeholder demo that jumps over lazy security! 🦊
