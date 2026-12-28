import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { HUMAN_REVIEW } from "~/src/modules/_core/constants/human-review"
import { SKILLS } from "~/src/modules/_core/constants/skills"

import { countWords } from "~/src/lib/checks/word-count"
import { namedSkills } from "~/src/lib/dependencies/skill-names"
import { ownSkills, readSkillsLock } from "~/src/lib/dependencies/skills-lock"
import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const NEXT_SECTION = /\n## /u
const HUMAN_REVIEW_FILE = "src/modules/_core/constants/human-review.ts"

export const budgetProblems = (source: string): string[] => {
  const words = countWords(source)

  if (words <= AGENT_FILES.AGENTS.MAX_WORDS) {
    return []
  }

  return [
    `${AGENT_FILES.AGENTS.FILE} has ${words} words, more than the ${AGENT_FILES.AGENTS.MAX_WORDS} that every agent loads in each session: move the detail into the docs page it links`,
  ]
}

export const skillProblems = ({ skills, source }: { readonly skills: ReadonlySet<string>; readonly source: string }): string[] =>
  [...new Set(namedSkills(source))]
    .filter((name) => !skills.has(name))
    .map(
      (name) =>
        `${AGENT_FILES.AGENTS.FILE} names the skill ${name}, which neither ${SKILLS.LOCK_FILE} nor ${AGENT_FILES.AGENTS.SKILLS} holds`,
    )

export const humanReviewProblems = (source: string): string[] => {
  const [section = ""] = source.slice(source.indexOf(AGENT_FILES.AGENTS.REVIEW_HEADING)).split(NEXT_SECTION)

  return HUMAN_REVIEW.PATHS.filter((path) => !section.includes(`\`${path}\``)).map(
    (path) =>
      `${AGENT_FILES.AGENTS.FILE} does not list ${path} under ${AGENT_FILES.AGENTS.REVIEW_HEADING}, which ${HUMAN_REVIEW_FILE} lists`,
  )
}

export const claudeFileProblems = (root: string): string[] => {
  const path = join(root, AGENT_FILES.CLAUDE.FILE)

  if (existsSync(path) && readFileSync(path, "utf8") === AGENT_FILES.CLAUDE.SOURCE) {
    return []
  }

  return [
    `${AGENT_FILES.CLAUDE.FILE} must hold only the line ${AGENT_FILES.CLAUDE.SOURCE.trim()}, so Claude Code loads ${AGENT_FILES.AGENTS.FILE} and nothing else`,
  ]
}

export const agentFileProblems = (root: string): string[] => {
  const source = readFileSync(join(root, AGENT_FILES.AGENTS.FILE), "utf8")
  const skills = new Set([...Object.keys(readSkillsLock(root)), ...ownSkills(root)])

  return [...budgetProblems(source), ...skillProblems({ skills, source }), ...humanReviewProblems(source), ...claudeFileProblems(root)]
}

export const checkAgentFiles = (root = process.cwd()): void => {
  reportProblems({ passed: CHECKS.PASSED.AGENT_FILES, problems: agentFileProblems(root), title: "✗ The agent instructions drifted:" })
}

runProgram({ main: checkAgentFiles, meta: import.meta })
