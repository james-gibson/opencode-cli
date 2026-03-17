# @tv-episode-agent
Feature: TV Episode Script Agent Workflow

  Background:
    Given the TV Episode Agent pickle exists at "pickles/agents/ocd-tv-episode-agent.pickle"
    And the documentation guide exists at ".opencode/docs/guides/create-tv-episode-agent.md"
    And the output directory is configured to ".tmp/episode-output/"

  @basic
  Scenario: Create and run TV Episode Agent with Sesame Street scenario
    When I create a "ScriptWriter" subagent with skills "creative-writing" and "script-format"
    And I create an "EditorAgent" subagent with skills "editing" and "continuity-checking"
    And I create a "CounterAgent" subagent with skills "counting" and "enumeration"
    And I compose the subagents into a "tv-episode-agent"
    And I execute the action command with scenario "sesame-street-count" to output directory ".tmp/episode-output/"
    Then the script file should be created in ".tmp/episode-output/"
    And the script should contain character "Count Dracula"
    And the script should contain character "Elmo"
    And the script should count from "1" to "10"
    And I cleanup the test artifacts from ".tmp/episode-output/"

  @subagent-creation
  Scenario: Verify subagent creation
    When I create a "ScriptWriter" subagent
    Then the subagent should be registered in ".opencode/agent/composed/tv-episode-agent/script-writer.md"
    When I create an "EditorAgent" subagent
    Then the subagent should be registered in ".opencode/agent/composed/tv-episode-agent/editor-agent.md"
    When I create a "CounterAgent" subagent
    Then the subagent should be registered in ".opencode/agent/composed/tv-episode-agent/counter-agent.md"

  @script-output
  Scenario: Verify script output format
    When I execute the action command with scenario "sesame-street-count"
    Then the output should be in markdown format
    And the output should have scene headers
    And the output should have character dialogue

  @cleanup
  Scenario: Cleanup test artifacts
    Given test artifacts exist in ".tmp/episode-output/"
    When I cleanup the test artifacts
    Then the output directory should be empty or not exist
