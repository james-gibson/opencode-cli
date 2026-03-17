<!-- Context: development/integration | Priority: high | Version: 1.1 | Updated: 2026-03-17 -->

# Integration Navigation

**Purpose**: Integration contracts and shared payload behavior for connected systems.

**Last Updated**: 2026-03-17

---

## Quick Navigation

### Lookup
| File | Description | Priority |
|------|-------------|----------|
| `lookup/pricing-response-payload.md` | Multi-host pricing payload contract | high |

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
2. Follow the linked implementation files in `src/pricing/` and `mcp-wrapper.ts`

---

## Scope

- Remote HTTP MCP payload contracts
- Host-agnostic renderer selection
- Theme and fallback resolution rules

---

## Related Context

- `../backend/navigation.md` - Backend integration context
- `../principles/navigation.md` - Shared development principles
