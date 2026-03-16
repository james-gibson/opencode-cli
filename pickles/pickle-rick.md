# Pickle-Rick: The Pickle Methodology

> **Status**: Active | **Type**: Methodology | **Version**: 1.0

---

## What Are Pickles?

Pickles are **self-contained feature specifications** that capture:
- The problem being solved
- The proposed solution
- Acceptance criteria
- Working materials and references
- Relationships to other pickles, skills, and tasks

Think of pickles as **portable feature contracts** that can be:
- Created distributedly (UUID-based IDs)
- Referenced from any file
- Linked to backlog tasks
- Connected to skills and context files

---

## Why "Pickles"?

1. **Distributed-friendly**: UUIDs prevent collision when created across instances
2. **Self-contained**: Everything about a feature lives in one place
3. **Discoverable**: Can be found via skill commands or grep
4. **Traceable**: Links to backlog tasks, decisions, and lessons

---

## File Structure

```
opencode-cli/
├── pickles/                    # Active feature pickles
│   ├── pickle-rick.md         # This file - methodology reference
│   ├── cli/
│   │   └── <uuid>-feature-name.pickle
│   ├── integration/
│   │   └── <uuid>-feature-name.pickle
│   └── ...
│
├── pickled-notes/              # Historical record
│   ├── decisions/            # Decision logs
│   ├── lessons-learned/      # Insights and gotchas
│   └── references/           # Working materials, artifacts
│
└── (existing files)          # AGENTS.md, backlog/, etc.
```

---

## Naming Conventions

### Pickle Files

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `<uuid>-<slug>.pickle` | `a1b2c3d4-status-command.pickle` |
| Decision | `<uuid>-<slug>.md` in `pickled-notes/decisions/` | `b2c3d4e5-phase1-completion.md` |
| Lesson | `<uuid>-<slug>.md` in `pickled-notes/lessons-learned/` | `c3d4e5f6-backlog-limitation.md` |
| Reference | `<uuid>-<slug>.md` in `pickled-notes/references/` | `d4e5f6g7-api-docs.md` |

### UUID Generation

```bash
# Generate UUID
uuidgen | tr '[:upper:]' '[:lower:]'

# Or use Node.js
node -e "console.log(require('crypto').randomUUID())"
```

### Slug Guidelines

- Use kebab-case: `status-command`, `file-discovery`
- Keep it short but descriptive: 2-4 words max
- Reflect the feature name in backlog task

---

## Pickle Schema

### Feature Pickle (.pickle)

```markdown
---
id: <uuid>-<slug>
title: Feature Name
type: feature
status: draft | active | completed | deprecated
parent: <optional-pickle-id>
backlog_ref: <optional-task-id>
created: YYYY-MM-DD
updated: YYYY-MM-DD
pickles: [<related-pickle-ids>]
skills: [<relevant-skill-names>]
---

# Feature Name

## Problem
What problem does this solve? Why does it matter?

## Solution
How is it implemented? What approach was taken?

## Acceptance Criteria
- [ ] Criterion 1 - What must be true when complete
- [ ] Criterion 2 - Another measurable outcome

## Implementation Notes
- Technical details, architectural considerations
- Dependencies on other components
- Gotchas discovered during implementation

## References
- Working materials: pickled-notes/references/<uuid>-*.md
- Context files: .opencode/context/...
- External docs: ...

## See Also
- [pickle:<uuid>-<slug>] - Related pickle
- skill:<skill-name> - Related skill
- backlog:TASK-ID - Related task
```

### Decision Pickle

```markdown
---
id: <uuid>-<slug>
title: Decision Title
type: decision
status: decided | pending | deprecated
parent: <optional-pickle-id>
created: YYYY-MM-DD
updated: YYYY-MM-DD
---

# Decision Title

## Context
What situation prompted this decision?

## Decision
What was decided? Be specific.

## Rationale
Why this decision? What alternatives were considered?

## Alternatives Considered
| Alternative | Pros | Cons | Why Rejected? |
|-------------|------|------|---------------|
| Option A | ... | ... | ... |

## Impact
- **Positive**: What this enables
- **Negative**: Trade-offs made
- **Risk**: What could go wrong

## Related
- pickled-notes/lessons-learned/<uuid>-*.md
- pickles/<uuid>-*.pickle
```

---

## Reference Methods

### 1. Frontmatter

Add to any markdown file:

```markdown
---
pickles:
  - pickle-rick
  - a1b2c3d4-status-command
skills:
  - task-management
  - context7
---
```

### 2. See Also Section

At bottom of files:

```markdown
## See Also

- [pickle:a1b2c3d4-status-command] - CLI status feature
- skill:task-management - Task management skill
- .opencode/context/core/standards/project-intelligence.md
```

### 3. Inline Citations

Anywhere in text:

```markdown
This implementation follows the pattern defined in [pickle:a1b2c3d4-status-command].

See skill:task-management for how tasks are managed.
```

### 4. By Skill

Reference by skill name:

```markdown
Using skill:task-management, you can track pickle progress.
```

---

## Relationship to Other Systems

### Backlog.md Tasks

Pickles link to backlog tasks via `backlog_ref`:

```markdown
backlog_ref: TASK-CLI.1
```

This creates a bi-directional link:
- Task → Pickle (for detailed specification)
- Pickle → Task (for progress tracking)

### Context Files

Pickles reference context files in their References section:

```markdown
## References
- .opencode/context/core/standards/code-quality.md
- .opencode/context/project-intelligence/decisions-log.md
```

### Skills

Pickles can declare related skills:

```markdown
skills:
  - task-management
  - context7
```

---

## Creating a New Pickle

### Step 1: Generate UUID

```bash
uuidgen | tr '[:upper:]' '[:lower:]'
# Example: a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

### Step 2: Determine Category

| Category | Directory | Extension |
|----------|-----------|-----------|
| Feature | pickles/<category>/ | .pickle |
| Decision | pickled-notes/decisions/ | .md |
| Lesson | pickled-notes/lessons-learned/ | .md |
| Reference | pickled-notes/references/ | .md |

### Step 3: Create File

```bash
# Feature pickle
touch pickles/cli/a1b2c3d4-my-feature.pickle

# Decision
touch pickled-notes/decisions/a1b2c3d4-my-decision.md
```

### Step 4: Fill Template

Copy the appropriate schema above and fill in details.

### Step 5: Link from Backlog

Add `pickle_id` to backlog task, or reference in task description.

---

## Pickle Lifecycle

```
draft → active → completed
         ↓
      deprecated
```

| Status | Meaning |
|--------|---------|
| draft | Being defined, not yet started |
| active | In progress, being implemented |
| completed | Finished and verified |
| deprecated | Superseded by another pickle |

---

## Commands

### List All Pickles

```bash
# Find all pickles
find pickles pickled-notes -name "*.pickle" -o -name "*.md" | head -20

# Find pickle by slug
grep -r "status-command" pickles/
```

### Check Pickle Status

```bash
# Find all active pickles
grep -r "status: active" pickles/
```

---

## Examples

### Example 1: CLI Status Command

File: `pickles/cli/a1b2c3d4-status-command.pickle`

```markdown
---
id: a1b2c3d4-status-command
title: CLI Status Command
type: feature
status: active
backlog_ref: TASK-CRITICAL.1
created: 2026-03-16
updated: 2026-03-16
pickles: []
skills: []
---

# CLI Status Command

## Problem
Users need to verify instance connectivity and server health.

## Solution
Add `status` command to CLI that:
- Shows instance ID, root directory, server URL
- Tests server connectivity with ping
- Reports skill count

## Acceptance Criteria
- [ ] Command shows instance info
- [ ] Server reachability test works
- [ ] Skills count displayed

## See Also
- src/cli.ts - Implementation
- skill:task-management - Related skill
```

### Example 2: Decision - Backlog Limitation

File: `pickled-notes/decisions/b2c3d4e5-backlog-limitation.md`

```markdown
---
id: b2c3d4e5-backlog-limitation
title: Backlog CLI Parent Task Limitation
type: decision
status: decided
created: 2026-03-16
updated: 2026-03-16
---

# Backlog CLI Parent Task Limitation

## Context
Using backlog CLI with `-p PARENT` flag creates task files that overwrite each other.

## Decision
Avoid using parent flags when creating multiple related tasks.

## Rationale
The CLI stores tasks in files named `{parent-id}.md`. Multiple tasks share one file.

## See Also
- pickled-notes/lessons-learned/c3d4e5f6-backlog-usage.md
```

---

## Summary

| Concept | Description |
|---------|-------------|
| **Pickle** | Self-contained feature spec with UUID |
| **pickle-rick.md** | Static methodology reference (no UUID) |
| **pickled-notes/** | Historical decisions, lessons, references |
| **pickles/** | Active feature pickles |
| **Reference Methods** | Frontmatter, See Also, Inline, By Skill |

---

## Related

- AGENTS.md - Project overview and task backlog
- backlog/ - Task management
- .opencode/context/ - Context system
- .opencode/skills/ - Available skills
- pickled-notes/references/79625a2d-id-generation.md - ID systems & agent prompts
