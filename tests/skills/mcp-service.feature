Feature: MCP Service Manager
  As a developer
  I need to manage MCP services
  So I can start, stop, and debug MCP connections

  Background:
    Given the MCP service scripts are executable

  Scenario: Start MCP echo server in HTTP mode
    Given no MCP echo server is running on port 3005
    When I run the start command with "echo --port 3005 --http"
    Then the output includes "status": "started"
    And the output includes a PID
    And the output includes the endpoint URL

  Scenario: Check status of running MCP service
    Given an MCP echo server is running on port 3005
    When I run the status command for "echo"
    Then the output includes "running": true
    And the output includes the correct PID
    And the output includes the port number

  Scenario: Check status of stopped MCP service
    Given no MCP echo server is running
    When I run the status command for "echo"
    Then the output includes "running": false

  Scenario: Health check returns ok
    Given an MCP echo server is running on port 3005
    When I run the health command for "http://localhost:3005/health"
    Then the output includes "status": "ok"
    And the output includes "http_code": 200
    And the output includes response time in milliseconds

  Scenario: Health check fails for unreachable endpoint
    Given no MCP server is running on port 9999
    When I run the health command for "http://localhost:9999/health"
    Then the output includes "status": "error"
    And the output includes the HTTP error code

  Scenario: Stop running MCP service
    Given an MCP echo server is running on port 3005
    When I run the stop command for "echo"
    Then the output includes "status": "stopped"
    And the output includes the killed PID

  Scenario: List all running MCP processes
    Given multiple MCP services are running
    When I run the list command
    Then the output includes a count of running services
    And each service includes PID and port

  Scenario: Restart MCP service
    Given an MCP echo server is running on port 3005
    When I run the restart command for "echo --port 3006"
    Then the output includes a new PID
    And the new service is running on the new port

  Scenario: Toggle MCP in agent config - disable
    Given an agent config file exists at ".opencode/agent/subagents/code/coder-agent.md"
    When I run the toggle command to disable MCP for "coder-agent"
    Then the output includes "status": "updated"
    And the config file reflects the disabled state

  Scenario: Port conflict detection
    Given port 3005 is already in use
    When I try to start an MCP server on port 3005
    Then the output indicates the port is already in use
