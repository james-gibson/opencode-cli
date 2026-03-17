---
name: flexible-test-architecture
description: Using Cucumber as orchestrator with flexible tool selection per test step (jq, hurl, bash, fetch)
version: 1.0.0
author: opencode
type: context
category: testing
tags:
  - testing
  - gherkin
  - cucumber
  - architecture
  - flexible-tools
---

# Flexible Test Architecture

> **Pattern**: Use Cucumber as test orchestrator while allowing each step to use the best tool for the job.

---

## Concept

Rather than forcing all tests into a single framework, use Cucumber for structure + Gherkin for readability, while letting each step invoke whatever tool works best:

```typescript
// Step definition - chooses best tool internally
When('I check the health', async function() {
  // Could use curl + jq
  this.response = exec('curl -s http://localhost/health | jq .');
  
  // Or hurl
  this.response = exec('hurl health.hurl');
  
  // Or native fetch
  this.response = await fetch('http://localhost/health');
  
  // Whatever is most appropriate for THIS test
});
```

---

## Why This Works

| Benefit | Explanation |
|---------|-------------|
| **Best tool for job** | HTTP tests use hurl/curl, JSON uses jq, shell uses bash |
| **Readable Gherkin** | Features stay clean and domain-focused |
| **Single entry point** | Run all via `cucumber-js` |
| **Step reusability** | Steps can call sub-processes |

---

## Tool Selection Guide

| Test Type | Recommended Tool | Why |
|-----------|------------------|-----|
| HTTP health check | `curl` or `hurl` | Designed for HTTP, good assertions |
| JSON parsing | `jq` | Powerful JSON query language |
| Shell commands | `bash` | Native process execution |
| Simple fetch | `fetch` (JS) | No subprocess overhead |
| Complex assertions | Custom script | Can call multiple tools |

---

## Example: Mixed Tools in One Feature

```gherkin
Feature: User API

  Scenario: Create and retrieve user
    Given the API server is running
    When I create a user with name "Alice"
    Then the response includes the user ID
    And I can retrieve the user by ID
    And the user data matches what was created
```

```typescript
// Steps can mix tools as needed
When('I create a user with name {string}', async function(name) {
  // Use curl for HTTP POST
  this.createResult = exec(`curl -s -X POST ${API_URL}/users -d '{"name":"${name}"}'`);
});

Then('the response includes the user ID', function() {
  // Use jq to extract ID
  this.userId = exec(`echo '${this.createResult}' | jq -r '.id'`);
});

And('I can retrieve the user by ID', async function() {
  // Use fetch for simple GET
  this.getResult = await fetch(`${API_URL}/users/${this.userId}`);
});

And('the user data matches', function() {
  // Use jq to compare
  const match = exec(`jq -n --argjson created '${this.createResult}' --argjson got '${this.getResult}' '$created == $got'`);
  assert(match === 'true');
});
```

---

## Running Tests

```bash
# Run all skill tests
npx cucumber-js tests/skills/*.feature

# Run specific feature
npx cucumber-js tests/skills/npm-version.feature

# Run with verbose output
npx cucumber-js tests/skills/*.feature --format progress
```

---

## File Structure

```
tests/
├── skills/
│   ├── npm-version.feature    # Gherkin scenarios
│   ├── npm-version.steps.ts   # Step definitions
│   ├── mcp-service.feature
│   ├── mcp-service.steps.ts
│   ├── session-share.feature
│   ├── session-share.steps.ts
│   ├── echo-mcp.feature
│   └── echo-mcp.steps.ts
```

---

## Key Principles

1. **Gherkin first** - Keep scenarios readable for domain experts
2. **Steps are flexible** - Each step can use any tool internally
3. **Cleanup hooks** - Use Before/After to manage state (servers, ports)
4. **JSON output** - Commands should return parseable JSON when possible
5. **Shared world** - Use Cucumber world to pass data between steps

---

## Related Context

- `.opencode/skills/npm-version/` - Example skill with tests
- `.opencode/skills/mcp-service/` - Example skill with tests  
- `.opencode/skills/session-share/` - Example skill with tests
- `mcp-servers/echo-server.ts` - MCP server tested by echo-mcp tests
