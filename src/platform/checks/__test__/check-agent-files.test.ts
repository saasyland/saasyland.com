import { describe, expect, it } from "vite-plus/test"

import {
  PASSED,
  agentFileProblems,
  budgetProblems,
  checkAgentFiles,
  claudeFileProblems,
  namedSkills,
  skillProblems,
} from "~/src/platform/checks/check-agent-files"
import { FAILURE_EXIT_CODE } from "~/src/platform/executables"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { type LockedSkill, SKILLS_LOCK } from "~/src/platform/toolchain/skills-lock"

import { AGENTS_FILE, AGENTS_FILE_MAX_WORDS, CLAUDE_FILE, CLAUDE_FILE_SOURCE } from "~/src/modules/_core/constants/agent-files"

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
      `${AGENTS_FILE} names the skill ${MISSING}, which ${SKILLS_LOCK} does not lock`,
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
      files: { [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n` },
      skills: { [RESEND]: locked(RESEND) },
    })

    expect(agentFileProblems(root)).toStrictEqual([
      `${AGENTS_FILE} names the skill ${MISSING}, which ${SKILLS_LOCK} does not lock`,
      `${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else`,
    ])
  })
})

describe("checkAgentFiles", () => {
  it("prints that a repository passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    checkAgentFiles(
      createSkillsRepository({
        files: { [AGENTS_FILE]: `Read skill \`${RESEND}\`.\n`, [CLAUDE_FILE]: CLAUDE_FILE_SOURCE },
        skills: { [RESEND]: locked(RESEND) },
      }),
    )

    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints every problem of a repository that drifted and fails", () => {
    const output = captureProgramOutput()

    checkAgentFiles(createSkillsRepository({ files: { [AGENTS_FILE]: `Read skill \`${MISSING}\`.\n` } }))

    expect(output.stderr()).toBe(
      `✗ The agent instructions drifted:\n  ${AGENTS_FILE} names the skill ${MISSING}, which ${SKILLS_LOCK} does not lock\n  ${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else\n`,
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
