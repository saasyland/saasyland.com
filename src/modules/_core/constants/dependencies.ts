export const DEPENDENCIES = {
  AUDIT_FIX_SCRIPT: ["run", "deps:audit", "fix"],
  FILE: {
    BUNFIG: "bunfig.toml",
    BUN_LOCK: "bun.lock",
    PACKAGE_JSON: "package.json",
  },
  GITHUB_ACTION: {
    COMMIT: /^[\da-f]{40}$/u,
    RELEASE_TAG: /^v?\d+\.\d+\.\d+$/u,
  },
  MIGRATE_OPTIONS: ["--no-interactive", "--no-agent", "--no-editor", "--no-hooks"],
  NPM_REGISTRY: "https://registry.npmjs.org",
  UPDATES: {
    COMMAND: "bun run deps:update",
    ISSUE_ACTION: { CLOSED: "closed", CREATED: "created", NONE: "none", UPDATED: "updated" },
    ISSUE_TITLE: "Dependency and skills updates available",
    REPORT_MODE: { FIND: "find", ISSUE: "issue" },
    UP_TO_DATE_COMMENT: "Every dependency, agent skill and GitHub Action is on its latest version.",
  },
  VITE_PLUS: "vite-plus",
} as const
