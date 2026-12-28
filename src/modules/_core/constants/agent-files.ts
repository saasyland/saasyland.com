import { ROUTES } from "~/src/routes"

const SKILL_SECTION = {
  DONE_WHEN: "Done when",
  NOT_COVERED_BY_CHECKS: "Not covered by checks",
  READ_FIRST: "Read first",
  REFERENCES: "References",
  STEPS: "Steps",
} as const

export const AGENT_FILES = {
  AGENTS: {
    FILE: "AGENTS.md",
    MAX_WORDS: 1200,
    REVIEW_HEADING: "## Human review required",
    RULES_HEADING: "## Rules without exceptions",
    SKILLS: ".agents/skills",
  },
  CLAUDE: {
    FILE: "CLAUDE.md",
    SOURCE: "@AGENTS.md\n",
  },
  SKILL: {
    DESCRIPTION_MAX_LENGTH: 250,
    DOCS_PATH: `${ROUTES.DOCS.INDEX}/agents/skills`,
    FILE: "SKILL.md",
    MAX_LINES: 150,
    REQUIRED_SECTIONS: [SKILL_SECTION.STEPS, SKILL_SECTION.DONE_WHEN, SKILL_SECTION.NOT_COVERED_BY_CHECKS],
    SECTION: SKILL_SECTION,
    SECTIONS: [
      SKILL_SECTION.READ_FIRST,
      SKILL_SECTION.STEPS,
      SKILL_SECTION.DONE_WHEN,
      SKILL_SECTION.NOT_COVERED_BY_CHECKS,
      SKILL_SECTION.REFERENCES,
    ],
  },
} as const
