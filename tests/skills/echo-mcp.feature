Feature: Echo MCP Server
  As a developer
  I need a test MCP server
  So I can verify MCP connectivity and test tooling

  Background:
    Given the echo MCP server is running

  Scenario: Echo a message
    Given a message is sent to the server
    When the echo tool is invoked with "message": "Hello"
    Then the server returns the message with a timestamp

  Scenario: Health check returns pong
    Given the server is running
    When the ping tool is invoked
    Then the server returns "pong": true
    And the response includes a timestamp

  Scenario: Kitchen sink returns complex data
    Given the client needs various data types
    When the kitchen_sink tool is invoked with include_array and include_object
    Then the response includes string, number, boolean, null
    And the response includes the array when requested
    And the response includes nested object when requested

  Scenario: Kitchen sink without options
    Given the client needs basic data
    When the kitchen_sink tool is invoked with no arguments
    Then the response includes string, number, boolean, null
    And array and nested are not included

  Scenario: Describe returns Gherkin feature
    Given the client needs server capabilities
    When the describe tool is invoked
    Then the response is a Gherkin Feature definition
    And it includes all scenarios the server supports

  Scenario: System info returns runtime metadata
    Given the client needs runtime information
    When the system_info tool is invoked
    Then the response includes hostname
    And the response includes PID
    And the response includes cwd
    And the response includes mode (stdio or http)
    And the response includes port if HTTP mode
    And the response includes platform and architecture

  Scenario: HTTP health endpoint
    Given the server is running in HTTP mode on port 3005
    When I make a GET request to /health
    Then the response includes "status": "ok"
    And the response includes server name
    And the response includes hostname and PID

  Scenario: HTTP MCP endpoint accepts JSON-RPC
    Given the server is running in HTTP mode
    When I POST a tools/list request
    Then the response includes the list of available tools

  Scenario: HTTP MCP endpoint handles tool calls
    Given the server is running in HTTP mode
    When I POST a tools/call request for "echo" with message
    Then the response includes the echoed message
