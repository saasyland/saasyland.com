import { describe, expect, it } from "vite-plus/test"

import { createSkillsRepository } from "~/src/platform/testing/lib/skills-repository"

import { AGENTS_FILE, AGENTS_FILE_MAX_WORDS, AGENTS_FILE_REVIEW_HEADING, CLAUDE_FILE, CLAUDE_FILE_SOURCE } from "~/src/data/agent-files"
import { HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

import { agentFileProblems, budgetProblems, claudeFileProblems, humanReviewProblems, skillProblems } from "~/scripts/check-agent-files"
import { namedSkills } from "~/scripts/check-own-skills"
import { type LockedSkill, SKILLS_LOCK } from "~/scripts/skills-lock"

const RESEND = "resend"
const REACT_EMAIL = "react-email"
const START_CORE = "start-core"
const MISSING = "missing-skill"

const locked = (name: string): LockedSkill => ({ computedHash: "a1", skillPath: `skills/${name}/SKILL.md`, source: "resend/resend-skills" })

describe("namedSkills", () => {
  it("reads every skill named after the word skill or skills", () => {
    const source = `- Email: skills \`${REACT_EMAIL}\` and \`${RESEND}\`; docs.\n- Server: skill \`${START_CORE}\`.\n- A \`code-span\` alone.`

    expect(namedSkills(source)).toStrictEqual([REACT_EMAIL, RESEND, START_CORE])
  })
})

describe("budgetProblems", () => {
  it("accepts a file within the word budget and names one past it", () => {
    expect(budgetProblems("word ".repeat(AGENTS_FILE_MAX_WORDS))).toStrictEqual([])
    expect(budgetProblems("word ".repeat(AGENTS_FILE_MAX_WORDS + 1))).toStrictEqual([
      `${AGENTS_FILE} has ${String(AGENTS_FILE_MAX_WORDS + 1)} words, more than the ${String(AGENTS_FILE_MAX_WORDS)} that every agent loads in each session: move the detail into the docs page it links`,
    ])
  })
})

describe("skillProblems", () => {
  it("names each skill that the lock does not hold, once", () => {
    const source = `skill \`${RESEND}\`, skill \`${MISSING}\`, skills \`${MISSING}\` and \`${RESEND}\``

    expect(skillProblems(source, new Set([RESEND]))).toStrictEqual([
      `${AGENTS_FILE} names the skill ${MISSING}, which neither ${SKILLS_LOCK} nor .agents/skills holds`,
    ])
  })
})

const reviewItem = (path: string): string => `- \`${path}\`: why.`

const reviewSection = (paths: readonly string[]): string =>
  `${AGENTS_FILE_REVIEW_HEADING}\n\n${paths.map((path) => reviewItem(path)).join("\n")}\n`

describe("humanReviewProblems", () => {
  it("accepts a human-review section that lists every protected path", () => {
    expect(humanReviewProblems(`# Title\n\n${reviewSection(HUMAN_REVIEW_PATHS)}\n## Next\n`)).toStrictEqual([])
  })

  it("names each protected path the section leaves out, even when another section names it", () => {
    const [first, ...rest] = HUMAN_REVIEW_PATHS

    expect(humanReviewProblems(`${reviewSection(rest)}\n## Next\n\n\`${first}\`\n`)).toStrictEqual([
      `${AGENTS_FILE} does not list ${first} under ${AGENTS_FILE_REVIEW_HEADING}, which src/data/human-review.ts protects`,
    ])
  })
})

describe("claudeFileProblems", () => {
  const problem = `${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else`

  it("accepts a CLAUDE.md that only imports AGENTS.md", () => {
    expect(claudeFileProblems(createSkillsRepository({ files: { [CLAUDE_FILE]: CLAUDE_FILE_SOURCE } }))).toStrictEqual([])
  })

  it("names a missing CLAUDE.md and one with instructions of its own", () => {
    expect(claudeFileProblems(createSkillsRepository({}))).toStrictEqual([problem])
    expect(claudeFileProblems(createSkillsRepository({ files: { [CLAUDE_FILE]: `${CLAUDE_FILE_SOURCE}Also do this.\n` } }))).toStrictEqual([
      problem,
    ])
  })
})

describe("agentFileProblems", () => {
  it("checks the budget, the skills and CLAUDE.md of a repository", () => {
    const root = createSkillsRepository({
      files: { [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW_PATHS)}` },
      skills: { [RESEND]: locked(RESEND) },
    })

    expect(agentFileProblems(root)).toStrictEqual([
      `${AGENTS_FILE} names the skill ${MISSING}, which neither ${SKILLS_LOCK} nor .agents/skills holds`,
      `${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else`,
    ])
  })
})
