import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { AGENTS_FILE, AGENTS_FILE_MAX_WORDS, AGENTS_FILE_REVIEW_HEADING, CLAUDE_FILE, CLAUDE_FILE_SOURCE } from "~/src/data/agent-files"
import { HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

import { countWords } from "~/src/lib/word-count"

import { FAILURE_EXIT_CODE } from "~/scripts/run-command"
import { SKILLS_LOCK, readSkillsLock } from "~/scripts/skills-lock"

const SKILL_NAMES = /\bskills? (?<names>`[\w-]+`(?:(?:, | and )`[\w-]+`)*)/gu
const CODE_SPAN = /`(?<name>[\w-]+)`/gu
const NEXT_SECTION = /\n## /u

export const PASSED = `✅ ${AGENTS_FILE} stays within its word budget, names only locked skills, lists every path under human review, and ${CLAUDE_FILE} imports it.`

export const namedSkills = (source: string): string[] =>
  [...source.matchAll(SKILL_NAMES)].flatMap(({ groups }) =>
    [...(groups?.["names"] ?? "").matchAll(CODE_SPAN)].map((match) => match.groups?.["name"] ?? ""),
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

export const skillProblems = (source: string, skills: ReadonlySet<string>): string[] =>
  [...new Set(namedSkills(source))]
    .filter((name) => !skills.has(name))
    .map((name) => `${AGENTS_FILE} names the skill ${name}, which ${SKILLS_LOCK} does not lock`)

export const humanReviewProblems = (source: string): string[] => {
  const [section = ""] = source.slice(source.indexOf(AGENTS_FILE_REVIEW_HEADING)).split(NEXT_SECTION)

  return HUMAN_REVIEW_PATHS.filter((path) => !section.includes(`\`${path}\``)).map(
    (path) => `${AGENTS_FILE} does not list ${path} under ${AGENTS_FILE_REVIEW_HEADING}, which src/data/human-review.ts protects`,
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
  const skills = new Set(Object.keys(readSkillsLock(root)))

  return [...budgetProblems(source), ...skillProblems(source, skills), ...humanReviewProblems(source), ...claudeFileProblems(root)]
}

if (import.meta.main) {
  const problems = agentFileProblems(process.cwd())

  if (problems.length > 0) {
    console.error(`✗ The agent instructions drifted:\n  ${problems.join("\n  ")}`)
    process.exit(FAILURE_EXIT_CODE)
  }

  console.log(PASSED)
}
