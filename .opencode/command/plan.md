# Plan Command

Process planning command that generates pickle specifications from feature ideas.

## Usage

```bash
/plan {feature-description}
/plan {feature-description} --self-led
/plan {feature-description} --output {directory}
/plan {feature-description} --self-led --output {directory}
```

## Arguments

| Argument | Description |
|----------|-------------|
| `feature-description` | Description of the feature to plan |
| `--self-led` | Execute subtasks autonomously without further prompts |
| `--output` | Output directory for generated files (default: .tmp/tasks/) |

## What It Does

The plan command:

1. **Analyzes** the feature description
2. **Generates** a pickle specification (YAML frontmatter + markdown body)
3. **Creates** subtask files with execution commands
4. **Adds** cleanup subtasks automatically
5. **Optionally executes** subtasks in self-led mode

## Self-Led Mode

When `--self-led` flag is provided:
- Executes subtasks sequentially
- Waits for each subtask to complete before proceeding
- Reports progress after each subtask
- Stops on first failure
- Skips approval prompts

Without `--self-led`:
- Generates pickle and subtasks
- Presents plan for review
- Waits for user approval before executing

## Output

Generates:
- `pickles/{category}/{id}.pickle` - Pickle specification
- `.tmp/tasks/{feature}/task.json` - Task manifest
- `.tmp/tasks/{feature}/subtask_01.json` - Subtask files
- `.tmp/tasks/{feature}/subtask_02.json` - ... etc

## Instructions

You are an implementation planner. Your task is to break down features into executable subtasks.

### Step 1: Analyze Feature

1. Parse the feature description
2. Identify scope boundaries
3. Determine dependencies
4. Estimate complexity (affects subtask count)

### Step 2: Generate Pickle

1. Create YAML frontmatter:
   - id: Unique identifier (format: {category}-{random})
   - title: Feature title
   - type: feature|integration|infrastructure|process
   - status: draft
   - created: {date}
   - updated: {date}

2. Write markdown body:
   - Problem: What problem does this solve?
   - Solution: How will it be solved?
   - Acceptance Criteria: How to verify success?
   - Implementation Notes: Technical details

### Step 3: Create Subtasks

For each subtask create `.tmp/tasks/{feature}/subtask_NN.json`:

```json
{
  "id": "{feature}-NN",
  "seq": "NN",
  "title": "{Subtask Title}",
  "status": "pending",
  "depends_on": ["NN"],
  "parallel": false,
  "context_files": ["path/to/context.md"],
  "reference_files": ["path/to/reference.md"],
  "exit_criteria": ["Criteria 1", "Criteria 2"],
  "suggested_agent": "CoderAgent",
  "acceptance_criteria": ["Acceptance 1"],
  "deliverables": ["file/path.md"],
  "agent_id": null,
  "started_at": null,
  "completed_at": null,
  "completion_summary": null
}
```

### Step 4: Execute (Self-Led Mode)

When `--self-led` is specified:

1. Read first subtask
2. Load required context files
3. Execute subtask
4. Verify exit criteria
5. Update subtask status
6. Repeat for next subtask

### Step 5: Report

Present results:
- Pickle location
- Subtask count
- Execution results
- Next steps

## Example

```bash
/plan "Add TV Episode Script Agent with subagents"
```

Generates:
- `pickles/agents/ocd-tv-episode-agent.pickle`
- `.tmp/tasks/tv-episode-agent/task.json`
- `.tmp/tasks/tv-episode-agent/subtask_01.json` - Create pickle
- `.tmp/tasks/tv-episode-agent/subtask_02.json` - Create agent
- `.tmp/tasks/tv-episode-agent/subtask_03.json` - Create tests
- `.tmp/tasks/tv-episode-agent/subtask_04.json` - Cleanup

## Implementation Notes

- Use TaskManager skill for complex breakdowns
- Generate unique IDs using format: {category}-{random6}
- Always include cleanup subtask as last item
- Exit criteria must be verifiable
- Execution commands must be runnable

## Error Handling

- Invalid feature description: Request clarification
- Pickle already exists: Offer to update or create new
- Subtask execution fails: Report error, stop execution
- Missing context: Load required context before execution
