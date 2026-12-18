import { describe, expect, it } from "vite-plus/test"

import {
  PASSED,
  agentFileProblems,
  budgetProblems,
  checkAgentFiles,
  claudeFileProblems,
  humanReviewProblems,
  namedSkills,
  skillProblems,
} from "~/src/platform/checks/check-agent-files"
import { FAILURE_EXIT_CODE } from "~/src/platform/executables"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { AGENTS_SKILLS } from "~/src/platform/toolchain/skills"
import { type LockedSkill, SKILLS_LOCK } from "~/src/platform/toolchain/skills-lock"

import {
  AGENTS_FILE,
  AGENTS_FILE_MAX_WORDS,
  AGENTS_FILE_REVIEW_HEADING,
  CLAUDE_FILE,
  CLAUDE_FILE_SOURCE,
} from "~/src/modules/_core/constants/agent-files"
import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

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

    expect(skillProblems({ skills: new Set([RESEND]), source })).toStrictEqual([
      `${AGENTS_FILE} names the skill ${MISSING}, which neither ${SKILLS_LOCK} nor ${AGENTS_SKILLS} holds`,
    ])
  })
})

const reviewItem = (path: string): string => `- \`${path}\`: why.`

const reviewSection = (paths: readonly string[]): string =>
  `${AGENTS_FILE_REVIEW_HEADING}\n\n${paths.map((path) => reviewItem(path)).join("\n")}\n`

describe("humanReviewProblems", () => {
  it("accepts a human-review section that lists every path under human review", () => {
    expect(humanReviewProblems(`# Title\n\n${reviewSection(HUMAN_REVIEW_PATHS)}\n## Next\n`)).toStrictEqual([])
  })

  it("names each path the section leaves out, even when another section names it", () => {
    const [first, ...rest] = HUMAN_REVIEW_PATHS

    expect(humanReviewProblems(`${reviewSection(rest)}\n## Next\n\n\`${first}\`\n`)).toStrictEqual([
      `${AGENTS_FILE} does not list ${first} under ${AGENTS_FILE_REVIEW_HEADING}, which src/modules/_core/constants/human-review.ts lists`,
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
  it("checks the budget, the skills, the human-review list and CLAUDE.md of a repository", () => {
    const root = createSkillsRepository({
      files: { [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW_PATHS)}` },
      skills: { [RESEND]: locked(RESEND) },
    })

    expect(agentFileProblems(root)).toStrictEqual([
      `${AGENTS_FILE} names the skill ${MISSING}, which neither ${SKILLS_LOCK} nor ${AGENTS_SKILLS} holds`,
      `${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else`,
    ])
  })

  it("accepts a skill of the repository's own in .agents/skills that the lock does not hold", () => {
    const root = createSkillsRepository({
      files: {
        [`${AGENTS_SKILLS}/${MISSING}/SKILL.md`]: "# Own skill\n",
        [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW_PATHS)}`,
        [CLAUDE_FILE]: CLAUDE_FILE_SOURCE,
      },
      tracked: true,
    })

    expect(agentFileProblems(root)).toStrictEqual([])
  })
})

describe("checkAgentFiles", () => {
  it("prints that a repository passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    checkAgentFiles(
      createSkillsRepository({
        files: { [AGENTS_FILE]: `Read skill \`${RESEND}\`.\n\n${reviewSection(HUMAN_REVIEW_PATHS)}`, [CLAUDE_FILE]: CLAUDE_FILE_SOURCE },
        skills: { [RESEND]: locked(RESEND) },
      }),
    )

    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints every problem of a repository that drifted and fails", () => {
    const output = captureProgramOutput()

    checkAgentFiles(
      createSkillsRepository({ files: { [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW_PATHS)}` } }),
    )

    expect(output.stderr()).toBe(
      `✗ The agent instructions drifted:\n  ${AGENTS_FILE} names the skill ${MISSING}, which neither ${SKILLS_LOCK} nor ${AGENTS_SKILLS} holds\n  ${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else\n`,
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("checks the working directory, where bun run starts it, when it is given no repository", () => {
    const output = captureProgramOutput()

    checkAgentFiles()

    expect(output.stdout()).toBe(`${PASSED}\n`)
  })
})
