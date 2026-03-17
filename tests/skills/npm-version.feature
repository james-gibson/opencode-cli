Feature: NPM Version Checker
  As a developer
  I need to check npm package versions
  So I can verify dependencies and debug issues

  Background:
    Given a Node.js project with npm installed

  Scenario: Check installed version of a package
    Given the package "typescript" is installed in node_modules
    When I run the check command for "typescript"
    Then the output includes "installed" with the version number
    And the output includes "location" pointing to node_modules

  Scenario: Check latest version from npm registry
    Given no assumptions about package installation
    When I run the latest command for "react"
    Then the output includes "latest" with the version from npm
    And the output includes the package description

  Scenario: List all outdated packages
    Given a project with dependencies in node_modules
    When I run the outdated command
    Then the output includes an array of outdated packages
    And each package includes current, wanted, and latest versions

  Scenario: Full version report for a package
    Given the package "express" is installed
    When I run the report command for "express"
    Then the output includes "installed", "wanted", and "latest" versions
    And the output includes "isOutdated" as a boolean
    And the output includes "isMajorOutdated" as a boolean

  Scenario: Package not installed
    Given the package "nonexistent-pkg-xyz" is not installed
    When I run the check command for "nonexistent-pkg-xyz"
    Then the output includes "installed": null
    And the output includes the latest available version

  Scenario: Package not found in registry
    Given the package "definitely-not-a-real-package-12345" does not exist
    When I run the latest command for "definitely-not-a-real-package-12345"
    Then the output includes an error message
