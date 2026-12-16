export interface SkillSource {
  readonly packages: readonly string[]
}

export const SKILL_DESCRIPTION_BUDGET = 8000

export const SKILL_SOURCES = {
  "TanStack/router": { packages: ["@tanstack/react-router", "@tanstack/react-start"] },
  "TanStack/table": { packages: ["@tanstack/react-table"] },
  "better-auth/skills": { packages: ["better-auth"] },
  "cloudflare/skills": { packages: ["@cloudflare/vite-plugin", "cf"] },
  "polarsource/agent-toolkit": { packages: ["@polar-sh/*"] },
  "remotion-dev/skills": { packages: [] },
  "resend/resend-skills": { packages: ["react-email", "resend"] },
} as const satisfies Record<string, SkillSource>
