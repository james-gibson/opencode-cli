Feature: MCP Skill Aggregation

  Verifies that when multiple MCP clients connect to a server,
  their skill sets are properly aggregated.

  Scenario: Second client connects - skills should be B + C
    Given the prototype server is running
    And a second MCP client with Set C skills is connected
    When I query the aggregated skills
    Then I should see Set C skills from the second client
    And I should NOT see Set A skills

  Scenario: Unconnected client joins - skills should be A + B + C
    Given the prototype server is running
    And a second MCP client with Set C skills is connected
    And an unconnected MCP client with Set A skills joins
    When I query the aggregated skills
    Then I should see Set A skills from the unconnected client
    And I should see Set C skills from the second client

  Scenario: Skills should be deduplicated on aggregation
    Given multiple MCP clients with overlapping skill names
    When I query the aggregated skills
    Then each skill name should appear only once
