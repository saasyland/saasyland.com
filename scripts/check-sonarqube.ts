import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"
import { sonarQubeReport } from "~/src/integrations/sonarqube/sonarqube"

import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE, SYSTEM_EXECUTABLE, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const targetSchema = zod.union([
  zod.tuple([]).transform(() => ({
    name: GITHUB_MAIN_BRANCH,
    ref: `refs/heads/${GITHUB_MAIN_BRANCH}`,
    scope: { branch: GITHUB_MAIN_BRANCH },
  })),
  zod.tuple([zod.string().regex(/^[1-9]\d*$/u)]).transform(([pullRequest]) => ({
    name: `pull request #${pullRequest}`,
    ref: `refs/pull/${pullRequest}/head`,
    scope: { pullRequest },
  })),
])

const pushedCommitSchema = zod
  .string()
  .regex(/^[\da-f]{40}\t/u, "GitHub has no such branch or pull request")
  .transform((line) => line.slice(0, line.indexOf("\t")))

const target = targetSchema.parse(scriptArguments())
const git = systemExecutable({ name: SYSTEM_EXECUTABLE.GIT })
const commit = pushedCommitSchema.parse(execFileSync(git, ["ls-remote", "origin", target.ref], { encoding: "utf8" }))

process.stdout.write(`Waiting for SonarQube Cloud to read ${commit} of ${target.name}…\n`)

const { passed, text } = await sonarQubeReport({ ...target, commit })

process.stdout.write(`${text}\n`)
process.exitCode = passed ? SUCCESS_EXIT_CODE : FAILURE_EXIT_CODE
