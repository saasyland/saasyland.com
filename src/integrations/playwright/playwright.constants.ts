export const PLAYWRIGHT = {
  EXPECTED_STATUS: {
    FAILED: "failed",
    INTERRUPTED: "interrupted",
    PASSED: "passed",
    SKIPPED: "skipped",
    TIMED_OUT: "timedOut",
  },
  OUTCOME: {
    EXPECTED: "expected",
    FLAKY: "flaky",
    SKIPPED: "skipped",
    UNEXPECTED: "unexpected",
  },
  TITLE_SEPARATOR: " › ",
} as const
