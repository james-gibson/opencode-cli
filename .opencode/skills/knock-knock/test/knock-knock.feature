Feature: Knock-Knock Remote Discovery
  As a user
  I want to discover remote servers via knock-knock protocol
  So I can learn about their capabilities in a fun way

  Background:
    Given a remote server is running on port 7015

  Scenario: Initiate knock-knock - get "Who's there?"
    Given I send a GET request to "/knock-knock"
    Then the response is "Who's there?"

  Scenario: Respond with setup - get "[who] who?"
    Given I send GET "/knock-knock?who=Session+link"
    Then the response is "Session link who?"

  Scenario: Complete joke and receive Gherkin intro
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=gherkin"
    Then the response contains "Feature:"
    And the response contains "Remote Self-Introduction"
    And the response contains remote name
    And the response contains capabilities

  Scenario: Complete joke and receive JSON intro
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=json"
    Then the response is valid JSON
    And it includes "knock" with setup and punchline
    And it includes "remote" with name and url
    And it includes "capabilities"

  Scenario: Complete joke with session ID
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&session=sess_test_123"
    Then the response contains "sess_test_123"
    And the response contains "/join/sess_test_123"

  Scenario: Different punchline - Remote
    Given I send GET "/knock-knock?who=Remote&punchline=Remote+who?+Right+here!"
    Then the response contains "Remote who?"
    And the response contains "Remote who? Right here!"

  Scenario: Different punchline - Server
    Given I send GET "/knock-knock?who=Server&punchline=Ser-very+nice+to+meet+you!"
    Then the response contains "Server who?"
    And the response contains "Ser-very nice to meet you!"

  Scenario: Without format defaults to Gherkin
    Given I send GET "/knock-knock?who=Test&punchline=Test+punchline"
    Then the response contains "Feature:"

  Scenario: With session provides join URL
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&session=my_session&format=json"
    Then the response includes session with id "my_session"
    And the response includes join_url

  # Echo MCP Server Tests

  Scenario: Echo MCP knock_knock tool - initiate
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="" and punchline=""
    Then the response is "Who's there?"

  Scenario: Echo MCP knock_knock tool - with who
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="Echo" and punchline=""
    Then the response is "Echo who?"

  Scenario: Echo MCP knock_knock tool - complete with Gherkin
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="Echo" and punchline="Echo who? Echo-server at your service!" and format="gherkin"
    Then the response contains "Feature:"
    And the response contains "Echo MCP Server Introduction"

  Scenario: Echo MCP knock_knock tool - complete with JSON
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="Echo" and punchline="Echo who? Echo-server!" and format="json"
    Then the response is valid JSON
    And it includes "knock" with setup "Echo"
    And it includes "capabilities" array

  Scenario: Echo MCP /knock-knock HTTP endpoint
    Given the echo MCP server is running on port 3005
    When I make a GET request to http://localhost:3005/knock-knock
    Then the response is "Who's there?"

  Scenario: Echo MCP /knock-knock with who parameter
    Given the echo MCP server is running on port 3005
    When I make a GET request to http://localhost:3005/knock-knock?who=Test
    Then the response is "Test who?"

  Scenario: Echo MCP /knock-knock with full joke
    Given the echo MCP server is running on port 3005
    When I make a GET request to http://localhost:3005/knock-knock?who=Test&punchline=Test+punchline&format=gherkin
    Then the response contains "Feature:"
    And the response contains "echo-mcp-server"

  # Key authentication tests

  Scenario: Knock with valid default-key
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=json&key=default-key"
    Then the response is valid JSON
    And it includes "granted" with key "default-key"

  Scenario: Knock with valid readonly-key
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=json&key=readonly-key"
    Then the response is valid JSON
    And it includes "granted" with key "readonly-key"
    And it includes "read_only": true

  Scenario: Knock with invalid key
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=json&key=invalid-key"
    Then the response is valid JSON
    And it does not include "granted"

  Scenario: Knock without key gets full access
    Given I send GET "/knock-knock?who=Session+link&punchline=Link-edy+link+link&format=json"
    Then the response is valid JSON
    And it does not include "granted"

  # Echo MCP key tests

  Scenario: Echo MCP knock_knock with valid key
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="Echo" and punchline="Echo who?" and format="json" and key="default-key"
    Then the response is valid JSON
    And it includes "granted" with key "default-key"

  Scenario: Echo MCP knock_knock with readonly key limits tools
    Given the echo MCP server is running on port 3005
    When I call knock_knock with who="Echo" and punchline="Echo who?" and format="json" and key="readonly-key"
    Then the response is valid JSON
    And it includes "allowed" with mcp_tools "echo"

  # Shell script tests

  Scenario: knock.sh script performs full exchange
    Given the knock.sh script exists
    When I run knock.sh against localhost:7015
    Then it outputs "Knock knock"
    And it outputs "Who's there?"
    And it outputs "Session link"
    And it outputs "Session link who?"
    And it outputs "Link-edy link link!"
    And it contains "Feature:" in the response
