Feature: MCP Test Harness
  As a tester
  I want to test MCP servers generically
  So I can verify tool behavior without manual setup

  Background:
    Given an MCP server "echo" is running at "mcp-servers/echo-server.ts"

  Scenario: List available tools
    When I list all available tools
    Then the response is valid JSON
    And I should see tool "echo"
    And I should see tool "ping"
    And I should see tool "describe"

  Scenario: Echo a message via HTTP
    When I call tool "echo" with "message" "Hello World"
    Then the response should contain "Hello World"

  Scenario: Ping returns pong
    When I call tool "ping" with "message" ""
    Then the response should contain "pong"

  Scenario: Get Gherkin description
    When I get the Gherkin description
    Then the response should contain "Feature:"

  Scenario: Knock-knock via MCP tool
    When I call tool "knock_knock" with "who" ""
    Then the response should contain "Who's there?"

  Scenario: Knock-knock with who
    When I call tool "knock_knock" with "who" "Test"
    Then the response should contain "Test who?"

  Scenario: Knock-knock complete
    When I call tool "knock_knock" with "who" "Session"
    And I call tool "knock_knock" with "punchline" "Link-edy link"
    Then the response should contain "Session"
