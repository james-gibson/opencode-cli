# @tv-episode-agent-modification
Feature: TV Episode Agent Modification Test

  Background:
    Given the documentation guide exists at ".opencode/docs/guides/create-tv-episode-agent.md"
    And the original guide content is backed up

  @modification
  Scenario: Modify guide to change counting to alphabet
    When I modify the guide to change "counting to 10" to "counting the alphabet A-Z"
    And I execute the action command with scenario "alphabet-count"
    Then the script should contain letters "A" through "Z"
    And I restore the original guide content

  @verification
  Scenario: Verify modification test
    Given I modify the guide
    When I read the modified guide
    Then the guide should contain "A-Z" instead of ""

  @restore
  Scenario: Restore original guide content
    Given the guide was previously modified
    When I restore the original guide content
    Then the guide should contain "1" through "10"
    And the original content is restored
