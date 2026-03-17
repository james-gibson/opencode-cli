<!-- Context: development/integration/lookup | Priority: high | Version: 1.0 | Updated: 2026-03-17 -->

# Lookup: Pricing Response Payload

**Purpose**: Quick reference for the shared multi-host pricing payload delivered over remote HTTP MCP.

**Last Updated**: 2026-03-17

---

## Contract Summary

| Item | Value | Notes |
|------|-------|-------|
| Transport | Remote HTTP MCP | Same host-agnostic JSON payload for every renderer |
| Supported `renderTarget` | `react-card`, `web-component`, `markdown` | Shared contract default is `react-card` |
| CLI default | `markdown` | CLI callers may choose a caller-side default different from contract default |
| Supported `uiTheme` | `host`, `light`, `dark`, `system` | Theme metadata is always echoed |
| Required fallback | `fallback.markdownTable`, `fallback.textSummary` | Present on every response |

---

## `renderTarget` Resolution

| Requested | Resolved | Rule |
|-----------|----------|------|
| `react-card` | `react-card` | Preferred shared-contract default |
| `web-component` | `web-component` | Rich renderer when host supports it |
| `markdown` | `markdown` | Plain-text safe target |
| Unknown value | `markdown` | Include fallback reason explaining unsupported target |
| Omitted in shared contract | `react-card` | Server contract default |
| Omitted by CLI caller | `markdown` | Caller policy is allowed to override before request |

---

## `uiTheme` Resolution

| Requested | Resolution | Notes |
|-----------|------------|-------|
| `light` | Explicit light theme | Resolved server-side |
| `dark` | Explicit dark theme | Resolved server-side |
| `host` | Host-driven when renderer is rich | Preserve for `react-card` / `web-component` when possible |
| `system` | Host-driven when renderer is rich | Let host map system preference when possible |
| Any theme with `markdown` | No visual theme application | Echo requested theme metadata anyway |

---

## Response Guarantees

- Every response includes renderer-neutral fallback content.
- `markdown` ignores theme application but must still preserve requested theme metadata.
- Unsupported renderer requests degrade to `markdown` with a fallback reason.

## Minimal Shape

```json
{
  "renderTarget": "react-card",
  "uiTheme": "host",
  "fallback": {
    "markdownTable": "...",
    "textSummary": "..."
  }
}
```

## 📂 Codebase References

**Implementation**:
- `src/pricing/payload-builder.ts` - Shared host-agnostic payload builder
- `src/pricing/renderers.ts` - Renderer resolution rules
- `src/pricing/request.ts` - Request normalization and defaults
- `src/pricing/markdown.ts` - Markdown fallback generation
- `mcp-wrapper.ts` - Remote HTTP MCP transport integration

**Types**:
- `src/pricing/types.ts` - Shared pricing payload types

## Related

- `../navigation.md` - Integration loading entry point
