const UPDATE_ARGUMENT = "update"

export const SKILLS = {
  CLAUDE_DIRECTORY: ".claude/skills",
  CLI_ARGUMENTS: {
    INSTALL: ["install"],
    UPDATE: ["update", "--project", "--yes"],
  },
  COMMAND: {
    SYNC: "bun run skills:sync",
    UPDATE: "bun run skills:update",
  },
  DESCRIPTION_BUDGET: 8000,
  IGNORE_FILE: ".gitignore",
  LOCK_FILE: "skills-lock.json",
  PACKAGES_FILE: "src/lib/dependencies/skills-packages.json",
  REFERENCES: "references",
  SOURCES: {
    "TanStack/router": { packages: ["@tanstack/react-router", "@tanstack/react-start"] },
    "TanStack/table": { packages: ["@tanstack/react-table"] },
    "better-auth/skills": { packages: ["better-auth"] },
    "cloudflare/skills": { packages: ["@cloudflare/vite-plugin", "cf"] },
    "polarsource/agent-toolkit": { packages: ["@polar-sh/*"] },
    "remotion-dev/skills": { packages: [] },
    "resend/resend-skills": { packages: ["react-email", "resend"] },
  },
  UPDATE_ARGUMENT,
  UPDATE_SCRIPT: ["scripts/sync-skills.ts", UPDATE_ARGUMENT],
} as const
