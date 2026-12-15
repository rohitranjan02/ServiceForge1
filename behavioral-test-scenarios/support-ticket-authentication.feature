Feature: Support tenant authentication

Scenario: Valid tenant API key
  Given a configured tenant API key
  When a support API request is authenticated
  Then tenant identity is derived from the credential

Scenario: Invalid tenant API key
  Given an invalid or missing API key
  When a support API request is made
  Then the request is denied without trusting request tenant ID
