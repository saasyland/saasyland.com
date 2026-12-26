import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import {
  AGENTS_FILE,
  AGENTS_FILE_MAX_WORDS,
  AGENTS_FILE_REVIEW_HEADING,
  AGENTS_SKILLS,
  CLAUDE_FILE,
  CLAUDE_FILE_SOURCE,
} from "~/src/modules/_core/constants/agent-files"
import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

import { countWords } from "~/src/lib/checks/word-count"
import { namedSkills } from "~/src/lib/dependencies/skill-names"
import { SKILLS_LOCK, ownSkills, readSkillsLock } from "~/src/lib/dependencies/skills-lock"
import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const NEXT_SECTION = /\n## /u
const HUMAN_REVIEW_FILE = "src/modules/_core/constants/human-review.ts"

export const PASSED = `✅ ${AGENTS_FILE} stays within its word budget, names only skills it has, lists every path under human review, and ${CLAUDE_FILE} imports it.`

export const budgetProblems = (source: string): string[] => {
  const words = countWords(source)

  if (words <= AGENTS_FILE_MAX_WORDS) {
    return []
  }

  return [
    `${AGENTS_FILE} has ${words} words, more than the ${AGENTS_FILE_MAX_WORDS} that every agent loads in each session: move the detail into the docs page it links`,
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
  reportProblems({ passed: PASSED, problems: agentFileProblems(root), title: "✗ The agent instructions drifted:" })
}

runProgram({ main: checkAgentFiles, meta: import.meta })
