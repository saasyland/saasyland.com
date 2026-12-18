import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import { AGENTS_SKILLS } from "~/src/platform/toolchain/skills"
import { SKILLS_LOCK, ownSkills, readSkillsLock } from "~/src/platform/toolchain/skills-lock"

import {
  AGENTS_FILE,
  AGENTS_FILE_MAX_WORDS,
  AGENTS_FILE_REVIEW_HEADING,
  CLAUDE_FILE,
  CLAUDE_FILE_SOURCE,
} from "~/src/modules/_core/constants/agent-files"
import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

import { countWords } from "~/src/lib/word-count"

const SKILL_NAMES = /\bskills? (?<names>`[\w-]+`(?:(?:, | and )`[\w-]+`)*)/gu
const CODE_SPAN = /`(?<name>[\w-]+)`/gu
const NEXT_SECTION = /\n## /u
const HUMAN_REVIEW_FILE = "src/modules/_core/constants/human-review.ts"

export const PASSED = `✅ ${AGENTS_FILE} stays within its word budget, names only skills it has, lists every path under human review, and ${CLAUDE_FILE} imports it.`

const skillNamesSchema = zod.object({ names: zod.string() })
const skillNameSchema = zod.object({ name: zod.string() })

export const namedSkills = (source: string): string[] =>
  [...source.matchAll(SKILL_NAMES)].flatMap(({ groups }) =>
    [...skillNamesSchema.parse(groups).names.matchAll(CODE_SPAN)].map(({ groups: code }) => skillNameSchema.parse(code).name),
  )

export const budgetProblems = (source: string): string[] => {
  const words = countWords(source)

  if (words <= AGENTS_FILE_MAX_WORDS) {
    return []
  }

  return [
    `${AGENTS_FILE} has ${String(words)} words, more than the ${String(AGENTS_FILE_MAX_WORDS)} that every agent loads in each session: move the detail into the docs page it links`,
  ]
}

export const skillProblems = ({ skills, source }: { readonly skills: ReadonlySet<string>; readonly source: string }): string[] =>
  [...new Set(namedSkills(source))]
    .filter((name) => !skills.has(name))
    .map((name) => `${AGENTS_FILE} names the skill ${name}, which neither ${SKILLS_LOCK} nor ${AGENTS_SKILLS} holds`)

export const humanReviewProblems = (source: string): string[] => {
  const [section = ""] = source.slice(source.indexOf(AGENTS_FILE_REVIEW_HEADING)).split(NEXT_SECTION)

  return HUMAN_REVIEW_PATHS.filter((path) => !section.includes(`\`${path}\``)).map(
    (path) => `${AGENTS_FILE} does not list ${path} under ${AGENTS_FILE_REVIEW_HEADING}, which ${HUMAN_REVIEW_FILE} lists`,
  )
}

export const claudeFileProblems = (root: string): string[] => {
  const path = join(root, CLAUDE_FILE)

  if (existsSync(path) && readFileSync(path, "utf8") === CLAUDE_FILE_SOURCE) {
    return []
  }

  return [`${CLAUDE_FILE} must hold only the line ${CLAUDE_FILE_SOURCE.trim()}, so Claude Code loads ${AGENTS_FILE} and nothing else`]
}

export const agentFileProblems = (root: string): string[] => {
  const source = readFileSync(join(root, AGENTS_FILE), "utf8")
  const skills = new Set([...Object.keys(readSkillsLock(root)), ...ownSkills(root)])

  return [...budgetProblems(source), ...skillProblems({ skills, source }), ...humanReviewProblems(source), ...claudeFileProblems(root)]
}

export const checkAgentFiles = (root = process.cwd()): void => {
  const problems = agentFileProblems(root)

  if (problems.length > 0) {
    console.error(`✗ The agent instructions drifted:\n  ${problems.join("\n  ")}`)
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(PASSED)
  }
}

await runProgram({ main: checkAgentFiles, meta: import.meta })
