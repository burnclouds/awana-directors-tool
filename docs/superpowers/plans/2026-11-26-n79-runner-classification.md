# N79 test runner classification

Classify every nonzero test exit as a failure. For exit zero, report the real-files marker as a skip and otherwise report success. Preserve the Playwright and Node-only preflight skips.

Add a Node regression that runs the worker with a temporary JavaScript fixture that prints the skip marker and exits 1. Verify that the fixture reached the marker and that the worker records a failure with exit code 1. The owner or planner will run the test.
