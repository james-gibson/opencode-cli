Feature: Session Share
  As a user
  I need to share session join links
  So team members can connect to my session

  Background:
    Given the session-share script is executable

  Scenario: Share most recent session from remote server
    Given a remote server is running at "http://192.168.1.30:7000"
    And the server has active sessions
    When I run the share command with server URL
    Then the output includes the session ID
    And the output includes the join command
    And the output includes the quick share link
    And the output indicates "source": "remote"

  Scenario: Share session falls back to local config
    Given the remote server is unreachable
    And the local config has sessions
    When I run the share command
    Then the output includes a session from local config
    And the output indicates "source": "local"

  Scenario: Share specific session by ID
    Given multiple sessions exist
    When I run the share command with session ID "sess_001"
    Then the output shows only that specific session

  Scenario: No sessions available
    Given no sessions exist (remote unreachable, no local config)
    When I run the share command
    Then the output includes an error message
    And the output suggests starting a prototype server

  Scenario: Session not found with specific ID
    Given sessions exist but not the requested ID
    When I run the share command with invalid ID "sess_invalid"
    Then the output includes an error
    And the output lists available session IDs

  Scenario: Show all available sessions
    Given multiple sessions exist in local config
    When I run the share command without specifying a session
    Then the output lists all available sessions
    And each session shows ID, title, and project

  Scenario: Custom server URL
    Given I want to share via a different server
    When I run the share command with "http://localhost:7001"
    Then the join link uses the custom server URL
    And the join command uses the custom server URL

  Scenario: Quick share link format
    Given a session with ID "sess_123"
    And a server at "http://192.168.1.30:7000"
    When I run the share command
    Then the quick link follows format "{server}/join/{sessionId}"
    And the join command follows format "./cli.sh --url {server} --session {id}"
