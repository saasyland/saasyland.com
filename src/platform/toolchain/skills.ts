export interface SkillSource {
  readonly packages: readonly string[]
}

export const SKILL_DESCRIPTION_BUDGET = 8000

export const AGENTS_SKILLS = ".agents/skills"

export const CLAUDE_SKILLS = ".claude/skills"

export const IGNORE_FILE = ".gitignore"

export const SKILL_FILE = "SKILL.md"

export const SKILL_REFERENCES = "references"

export const UPDATE_ARGUMENT = "update"

export const SKILLS_UPDATE_SCRIPT: readonly string[] = ["scripts/sync-skills.ts", UPDATE_ARGUMENT]

export const linkTarget = (name: string): string => `../../${AGENTS_SKILLS}/${name}`

export const SKILL_SOURCES = {
  "TanStack/router": { packages: ["@tanstack/react-router", "@tanstack/react-start"] },
  "TanStack/table": { packages: ["@tanstack/react-table"] },
  "better-auth/skills": { packages: ["better-auth"] },
  "cloudflare/skills": { packages: ["@cloudflare/vite-plugin", "cf"] },
  "polarsource/agent-toolkit": { packages: ["@polar-sh/*"] },
  "remotion-dev/skills": { packages: [] },
  "resend/resend-skills": { packages: ["react-email", "resend"] },
} as const satisfies Record<string, SkillSource>
