Feature: Copilot actual usage

Scenario: Host reports actual usage
  Given Copilot CLI writes a valid usage-output-file
  When the host runner posts the phase attempt
  Then Java stores actual input/output/cached tokens and marks usage AVAILABLE

Scenario: Usage is unavailable
  Given the host cannot provide actual usage
  When the attempt is posted as ESTIMATED_ONLY or COPILOT_UNAVAILABLE
  Then Java marks actual usage UNAVAILABLE and uses estimates for budget checks
