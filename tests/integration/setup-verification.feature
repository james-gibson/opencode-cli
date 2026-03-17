# @setup-verification
Feature: Jest + Cucumber Setup Verification

  This test verifies that Jest and Cucumber are properly configured
  and can execute Gherkin-based integration tests.

  @smoke
  Scenario: Verify basic test execution works
    Given Jest is installed and configured
    And Cucumber is installed and configured
    When I run a simple Gherkin scenario
    Then the test should pass

  @verification
  Scenario: Verify file system operations work in steps
    Given the test directory "tests/integration" exists
    When I create a test file
    Then the file should be readable
    And I can clean up the test file
