---
id: tv-episode-agent
name: TV Episode Script Agent
type: agent
mode: composed
subagents:
  - script-writer
  - editor-agent
  - counter-agent
---

# tv-episode-agent

Composed agent for generating TV episode scripts.

## Subagents
- ScriptWriter: Write dialogue
- EditorAgent: Edit scripts
- CounterAgent: Count elements

## Usage
/action generate --scenario {name} --output {directory}
