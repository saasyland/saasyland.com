import { execFileSync } from "node:child_process"
import process from "node:process"

import { sonarQubeReport } from "~/src/integrations/sonarqube/sonarqube"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"

const target = scriptsZodSchemas.analysisTarget.parse(scriptArguments())
const git = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })
const commit = scriptsZodSchemas.pushedCommit.parse(execFileSync(git, ["ls-remote", "origin", target.ref], { encoding: "utf8" }))

process.stdout.write(`Waiting for SonarQube Cloud to read ${commit} of ${target.name}…\n`)

const { passed, text } = await sonarQubeReport({ ...target, commit })

process.stdout.write(`${text}\n`)
process.exitCode = passed ? PROGRAMS.EXIT_CODE.SUCCESS : PROGRAMS.EXIT_CODE.FAILURE
