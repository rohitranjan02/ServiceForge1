# Feature 2 QA Time Log

| Activity | Estimated | Actual | Notes |
|---|---|---|---|
| Test-plan and artifact inventory | M | Not separately timed | Existing repository files only; reservation artifacts remain absent. |
| Repository Maven test suite | M | 20.21 seconds | IntelliJ-bundled `mvn.cmd -f backend\pom.xml test` with local JDK 21; 21 tests, 13 passed, 7 failed, 1 errored. Raw output is preserved in `test-run-output.txt`. CI is configured for Java 17. |
| Validation report and QA records | M | Not separately timed | Report records Feature 2 gaps separately from existing suite failures. |
