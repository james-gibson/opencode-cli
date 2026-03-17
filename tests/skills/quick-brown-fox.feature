Feature: Quick Brown Fox placeholder skill
  In order to keep placeholder conventions reliable
  As a developer working on the Quick Brown Fox demonstration
  I want every resolver mode to behave predictably and be covered by automated checks

  Background:
    Given the quick brown fox demo is executable

  Scenario: Primary resolver exposes actual placeholder values
    When I run the quick brown fox demo in "primary" mode
    Then the output includes "sk-4A1b2c3d4e5f6g7h8i9j0"
    And the output includes "/Users/james/projects/myapp/config.json"
    And the output includes "james"
    And the output includes "sess_a3k4h7c8d9e0f1g2h3"
    And the output includes "Feature: CLI status command"

  Scenario: Redacted resolver hides sensitive data
    When I run the quick brown fox demo in "redacted" mode
    Then the output includes "****"
    And the output does not include "sk-4A1b2c3d4e5f6g7h8i9j0"
    And the output does not include "/Users/james/projects/myapp/config.json"

  Scenario: Honeypot resolver surfaces detection signals
    When I run the quick brown fox demo in "honeypot" mode
    Then the output includes "HONEYPOT RESOLVER"
    And the output includes "hunter2"
    And the output includes "⚠️  HONEYPOT TRIGGERED - ALERT SECURITY!"

  Scenario: Integrity resolver prints deterministic hashes
    When I run the quick brown fox demo in "integrity" mode
    Then the output includes "Hash computed from resolved value"
    And the integrity output includes the hash for "OpenAI API key"
    And the integrity output includes the hash for "Password"
