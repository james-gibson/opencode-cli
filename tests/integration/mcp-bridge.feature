Feature: MCP Bridge Integration Test

  Integration test to verify the CLI can execute a tool
  that the prototype server hosts via MCP, but the CLI
  does not have access to the script itself.

  Scenario: Generate TV Episode script via MCP bridge
    Given the prototype server is running with MCP enabled
    And the MCP tool "tv_episode_generate" is available
    When I call the tool "tv_episode_generate" with scenario "count-to-ten"
    Then the output should contain the word "One" through "TEN"
    And the output should contain character "Count"
    And the MCP response should be in markdown format

  Scenario: List available MCP tools
    Given the prototype server is running with MCP enabled
    When I call the tool "tools_list"
    Then the tool "tv_episode_generate" should be in the list
