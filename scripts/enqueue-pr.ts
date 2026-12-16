import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

import { decoratedSubject, subjectProblems } from "~/scripts/commit-msg"
import { FAILURE_EXIT_CODE, scriptArguments } from "~/scripts/run-command"

const argumentsSchema = zod.tuple([zod.string().regex(/^[1-9]\d*$/u)])
const pullRequestSchema = zod.object({ title: zod.string() })

const gh = (args: readonly string[]): string => execFileSync(systemExecutable(SYSTEM_EXECUTABLE.GH), args, { encoding: "utf8" }).trim()

export const squashTitle = (title: string): string => decoratedSubject(title.trim())

if (import.meta.main) {
  const [pullRequest] = argumentsSchema.parse(scriptArguments())
  const { title } = pullRequestSchema.parse(JSON.parse(gh(["pr", "view", pullRequest, "--json", "title"])))
  const problems = subjectProblems(title.trim())

  if (problems.length > 0) {
    process.stderr.write(`Pull request #${pullRequest} needs a conventional title:\n${problems.join("\n")}\n`)
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    const subject = squashTitle(title)

    if (subject !== title) {
      gh(["pr", "edit", pullRequest, "--title", subject])
    }

    gh(["pr", "merge", pullRequest, "--auto", "--squash"])
    process.stdout.write(`#${pullRequest} lands on main as "${subject} (#${pullRequest})" once the merge queue's checks pass.\n`)
  }
}
