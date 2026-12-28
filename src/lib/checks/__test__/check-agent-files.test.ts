import { describe, expect, it } from "vite-plus/test"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { HUMAN_REVIEW } from "~/src/modules/_core/constants/human-review"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import {
  agentFileProblems,
  budgetProblems,
  checkAgentFiles,
  claudeFileProblems,
  humanReviewProblems,
  skillProblems,
} from "~/src/lib/checks/check-agent-files"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND = "resend"
const MISSING = "missing-skill"

const locked = (name: string): Dependencies["lockedSkill"] => ({
  computedHash: "a1",
  skillPath: `skills/${name}/SKILL.md`,
  source: "resend/resend-skills",
})

describe(budgetProblems, () => {
  it("accepts a file within the word budget and names one past it", () => {
    expect(budgetProblems("word ".repeat(AGENT_FILES.AGENTS.MAX_WORDS))).toStrictEqual([])
    expect(budgetProblems("word ".repeat(AGENT_FILES.AGENTS.MAX_WORDS + 1))).toStrictEqual([
      `${AGENT_FILES.AGENTS.FILE} has ${AGENT_FILES.AGENTS.MAX_WORDS + 1} words, more than the ${AGENT_FILES.AGENTS.MAX_WORDS} that every agent loads in each session: move the detail into the docs page it links`,
    ])
  })
})

describe(skillProblems, () => {
  it("names each skill that the lock does not hold, once", () => {
    const source = `skill \`${RESEND}\`, skill \`${MISSING}\`, skills \`${MISSING}\` and \`${RESEND}\``

    expect(skillProblems({ skills: new Set([RESEND]), source })).toStrictEqual([
      `${AGENT_FILES.AGENTS.FILE} names the skill ${MISSING}, which neither ${SKILLS.LOCK_FILE} nor ${AGENT_FILES.AGENTS.SKILLS} holds`,
    ])
  })
})

const reviewItem = (path: string): string => `- \`${path}\`: why.`

const reviewSection = (paths: readonly string[]): string =>
  `${AGENT_FILES.AGENTS.REVIEW_HEADING}\n\n${paths.map((path) => reviewItem(path)).join("\n")}\n`

describe(humanReviewProblems, () => {
  it("accepts a human-review section that lists every path under human review", () => {
    expect(humanReviewProblems(`# Title\n\n${reviewSection(HUMAN_REVIEW.PATHS)}\n## Next\n`)).toStrictEqual([])
  })

  it("names each path the section leaves out, even when another section names it", () => {
    const [first, ...rest] = HUMAN_REVIEW.PATHS

    expect(humanReviewProblems(`${reviewSection(rest)}\n## Next\n\n\`${first}\`\n`)).toStrictEqual([
      `${AGENT_FILES.AGENTS.FILE} does not list ${first} under ${AGENT_FILES.AGENTS.REVIEW_HEADING}, which src/modules/_core/constants/human-review.ts lists`,
    ])
  })
})

describe(claudeFileProblems, () => {
  const problem = `${AGENT_FILES.CLAUDE.FILE} must hold only the line ${AGENT_FILES.CLAUDE.SOURCE.trim()}, so Claude Code loads ${AGENT_FILES.AGENTS.FILE} and nothing else`

  it("accepts a CLAUDE.md that only imports AGENTS.md", () => {
    expect(claudeFileProblems(createSkillsRepository({ files: { [AGENT_FILES.CLAUDE.FILE]: AGENT_FILES.CLAUDE.SOURCE } }))).toStrictEqual(
      [],
    )
  })

  it("names a missing CLAUDE.md and one with instructions of its own", () => {
    expect(claudeFileProblems(createSkillsRepository({}))).toStrictEqual([problem])
    expect(
      claudeFileProblems(createSkillsRepository({ files: { [AGENT_FILES.CLAUDE.FILE]: `${AGENT_FILES.CLAUDE.SOURCE}Also do this.\n` } })),
    ).toStrictEqual([problem])
  })
})

describe(agentFileProblems, () => {
  it("checks the budget, the skills, the human-review list and CLAUDE.md of a repository", () => {
    const root = createSkillsRepository({
      files: { [AGENT_FILES.AGENTS.FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW.PATHS)}` },
      skills: { [RESEND]: locked(RESEND) },
    })

    expect(agentFileProblems(root)).toStrictEqual([
      `${AGENT_FILES.AGENTS.FILE} names the skill ${MISSING}, which neither ${SKILLS.LOCK_FILE} nor ${AGENT_FILES.AGENTS.SKILLS} holds`,
      `${AGENT_FILES.CLAUDE.FILE} must hold only the line ${AGENT_FILES.CLAUDE.SOURCE.trim()}, so Claude Code loads ${AGENT_FILES.AGENTS.FILE} and nothing else`,
    ])
  })

  it("accepts a skill of the repository's own in .agents/skills that the lock does not hold", () => {
    const root = createSkillsRepository({
      files: {
        [`${AGENT_FILES.AGENTS.SKILLS}/${MISSING}/SKILL.md`]: "# Own skill\n",
        [AGENT_FILES.AGENTS.FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW.PATHS)}`,
        [AGENT_FILES.CLAUDE.FILE]: AGENT_FILES.CLAUDE.SOURCE,
      },
      tracked: true,
    })

    expect(agentFileProblems(root)).toStrictEqual([])
  })
})

describe(checkAgentFiles, () => {
  it("prints that a repository passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    checkAgentFiles(
      createSkillsRepository({
        files: {
          [AGENT_FILES.AGENTS.FILE]: `Read skill \`${RESEND}\`.\n\n${reviewSection(HUMAN_REVIEW.PATHS)}`,
          [AGENT_FILES.CLAUDE.FILE]: AGENT_FILES.CLAUDE.SOURCE,
        },
        skills: { [RESEND]: locked(RESEND) },
      }),
    )

    expect(output.stdout()).toBe(`${CHECKS.PASSED.AGENT_FILES}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints every problem of a repository that drifted and fails", () => {
    const output = captureProgramOutput()

    checkAgentFiles(
      createSkillsRepository({
        files: { [AGENT_FILES.AGENTS.FILE]: `Read skill \`${MISSING}\`.\n\n${reviewSection(HUMAN_REVIEW.PATHS)}` },
      }),
    )

    expect(output.stderr()).toBe(
      `✗ The agent instructions drifted:\n  ${AGENT_FILES.AGENTS.FILE} names the skill ${MISSING}, which neither ${SKILLS.LOCK_FILE} nor ${AGENT_FILES.AGENTS.SKILLS} holds\n  ${AGENT_FILES.CLAUDE.FILE} must hold only the line ${AGENT_FILES.CLAUDE.SOURCE.trim()}, so Claude Code loads ${AGENT_FILES.AGENTS.FILE} and nothing else\n`,
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("checks the working directory, where bun run starts it, when it is given no repository", () => {
    const output = captureProgramOutput()

    checkAgentFiles()

    expect(output.stdout()).toBe(`${CHECKS.PASSED.AGENT_FILES}\n`)
  })
})
