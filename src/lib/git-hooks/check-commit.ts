import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import process from "node:process"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { decoratedSubject, subjectOf, subjectProblems } from "~/src/lib/git-hooks/commit-rules"
import { branchCommand, footerReferences, namedBranch, referenceText, titleReference } from "~/src/lib/git-hooks/issue-links"
import { runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const ATTRIBUTION_DOCS = "https://saasyland.com/docs/conventions/git-workflow#no-ai-attribution"

const AI_TOOLS = [
  "aider",
  "anthropic",
  "chatgpt",
  "claude",
  "codex",
  "copilot",
  "cursor",
  "devin",
  "gemini",
  "openai",
  "openhands",
] as const

const AI_TOOL = new RegExp(String.raw`\b(?:${AI_TOOLS.join("|")})\b`, "iu")
const SCISSORS = /^# -+ >8 -+$/mu
const TRAILER = /^[a-z][\w-]*-by:/iu
const GENERATED_LINE = /^\P{L}*generated with\b/iu

const isAttribution = (line: string): boolean => GENERATED_LINE.test(line) || (TRAILER.test(line) && AI_TOOL.test(line))

const recordedPart = (message: string): string => {
  const [recorded = ""] = message.split(SCISSORS)

  return recorded
}

export const attributionProblems = (message: string): string[] => {
  const attributions = recordedPart(message)
    .split("\n")
    .flatMap((line, index) => (!line.startsWith(GIT_HOOKS.GIT_COMMENT) && isAttribution(line) ? [`line ${index + 1}: ${line.trim()}`] : []))

  if (attributions.length === 0) {
    return []
  }

  return [
    `The commit message credits an AI tool, and commits carry no AI attribution:\n   ${attributions.join("\n   ")}\n   Remove these lines and commit again. See ${ATTRIBUTION_DOCS}`,
  ]
}

export const issueLinkProblems = ({ branch, message }: { readonly branch: string; readonly message: string }): string[] => {
  const recorded = recordedPart(message)
  const title = subjectOf(recorded)

  if (title) {
    const footers = footerReferences(recorded)
    const [firstFooter] = footers
    const named = namedBranch(branch)
    const branchFooter = footers.find(({ issue }) => issue === named?.issue)
    const titled = titleReference(title)
    const reference = titled ?? branchFooter ?? firstFooter ?? (named && { issue: named.issue, repository: GITHUB.REPOSITORY.NAME })
    const text = referenceText(reference)
    const problems: string[] = []

    if (!titled) {
      problems.push(`The commit title does not end with the number of its issue. Write it as:\n   ${title} (${text})`)
    }

    if (!footers.some((footer) => referenceText(footer) === text)) {
      problems.push(`The commit message has no footer for the issue of its title. End it with a blank line and the line:\n   Refs ${text}`)
    }

    if (Boolean(branch) && (!named || named.issue !== reference?.issue)) {
      problems.push(
        `The branch ${branch} is not named ${GIT_HOOKS.BRANCH_FORMAT} with the issue of the commit title. Correct it with:\n   ${branchCommand({ branch, reference, title })}`,
      )
    }

    return problems.map((problem) => `${problem}\n   Then commit again. See ${GIT_HOOKS.ISSUE_LINKS_DOCS}`)
  }

  return []
}

const currentBranch = (): string =>
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["branch", "--show-current"], { encoding: "utf8" }).trim()

export const checkCommit = (): void => {
  const [messageFile = ""] = scriptArguments()

  const message = readFileSync(messageFile, "utf8")
  const title = subjectOf(message) ?? ""
  const problems = [...subjectProblems(title), ...attributionProblems(message), ...issueLinkProblems({ branch: currentBranch(), message })]
  const [firstProblem] = problems

  if (firstProblem) {
    process.stderr.write(problems.map((problem) => `\n❌  ${problem}\n\n`).join(""))
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE

    return
  }

  writeFileSync(
    messageFile,
    message.replace(title, () => decoratedSubject(title)),
  )
}

runProgram({ main: checkCommit, meta: import.meta })
