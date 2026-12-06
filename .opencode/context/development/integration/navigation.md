<!-- Context: development/integration | Priority: high | Version: 1.2 | Updated: 2026-03-19 -->

# Integration Navigation

**Purpose**: Integration contracts and shared payload behavior for connected systems.

**Last Updated**: 2026-03-19

---

## Quick Navigation

### Lookup
| File | Description | Priority |
|------|-------------|----------|
| `lookup/pricing-response-payload.md` | Multi-host pricing payload contract | high |
| `lookup/openai-pricing-spot-token-model.md` | Durable pricing scan and parsing notes | medium |

### Concepts / Examples / Guides / Errors
| Folder | Status |
|--------|--------|
| `concepts/` | _(No files yet)_ |
| `examples/` | _(No files yet)_ |
| `guides/` | _(No files yet)_ |
| `errors/` | _(No files yet)_ |

---

## Loading Strategy

**For pricing payload or renderer work**:
1. Load `lookup/pricing-response-payload.md`
2. Load `lookup/openai-pricing-spot-token-model.md` when you need pricing facts or parser selectors
3. Follow the linked implementation files in `src/pricing/` and `mcp-wrapper.ts`

---

## Scope

- Remote HTTP MCP payload contracts
- Host-agnostic renderer selection
- Theme and fallback resolution rules

---

## Related Context

- `../backend/navigation.md` - Backend integration context
- `../principles/navigation.md` - Shared development principles
