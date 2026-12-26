export const AGENTS_FILE = "AGENTS.md"
export const AGENTS_FILE_MAX_WORDS = 1200
export const AGENTS_FILE_REVIEW_HEADING = "## Human review required"
export const AGENTS_FILE_RULES_HEADING = "## Rules without exceptions"
export const AGENTS_SKILLS = ".agents/skills"
export const CLAUDE_FILE = "CLAUDE.md"
export const CLAUDE_FILE_SOURCE = `@${AGENTS_FILE}\n`
export const SKILL_DESCRIPTION_MAX_LENGTH = 250
export const SKILL_DOCS_PATH = "/docs/agents/skills"
export const SKILL_FILE = "SKILL.md"
export const SKILL_MAX_LINES = 150

export const SKILL_SECTION = {
  DONE_WHEN: "Done when",
  NOT_COVERED_BY_CHECKS: "Not covered by checks",
  READ_FIRST: "Read first",
  REFERENCES: "References",
  STEPS: "Steps",
} as const

export const REQUIRED_SKILL_SECTIONS = [SKILL_SECTION.STEPS, SKILL_SECTION.DONE_WHEN, SKILL_SECTION.NOT_COVERED_BY_CHECKS] as const

export const SKILL_SECTIONS = [
  SKILL_SECTION.READ_FIRST,
  SKILL_SECTION.STEPS,
  SKILL_SECTION.DONE_WHEN,
  SKILL_SECTION.NOT_COVERED_BY_CHECKS,
  SKILL_SECTION.REFERENCES,
] as const
