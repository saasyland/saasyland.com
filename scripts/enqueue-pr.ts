import { execFileSync } from "node:child_process"
import process from "node:process"
import type * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { CI } from "~/src/modules/_core/constants/ci"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { githubApi } from "~/src/lib/ci/github-api"
import { attemptAsync } from "~/src/lib/errors/result"
import { decoratedSubject, subjectProblems } from "~/src/lib/git-hooks/commit-rules"
import { runProgramAsync, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"

const JOURNEY_DOCS = "content/docs/testing/journey-suite.en-US.mdx#when-the-journey-fails"

const gh = (args: readonly string[]): string =>
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GH }), args, { encoding: "utf8" }).trim()

export const squashTitle = (title: string): string => decoratedSubject(title.trim())

const wholeJourneys = async (filter: string): Promise<zod.infer<typeof scriptsZodSchemas.journey>[]> => {
  const listed = await attemptAsync(() =>
    githubApi({
      args: [`repos/{owner}/{repo}/actions/workflows/journey.yml/runs?${filter}&status=completed&per_page=100`],
      schema: scriptsZodSchemas.journeys,
    }),
  )

  if (listed.ok) {
    return listed.value.workflow_runs
      .filter((run) => run.display_title === CI.JOURNEY.ALL_CHECKS)
      .toSorted((first, second) => second.run_started_at.localeCompare(first.run_started_at))
  }

  throw new Error("Nothing was queued: GitHub did not say whether the journey passed. Try again once it answers.", {
    cause: listed.error,
  })
}

const isRepaired = async (commit: string): Promise<boolean> => {
  const [newest] = await wholeJourneys(`head_sha=${commit}`)

  return newest?.conclusion === GITHUB.CHECK.CONCLUSION.SUCCESS
}

const refuse = (reason: string): void => {
  process.stderr.write(`${reason}\n`)
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

export const enqueuePr = async (): Promise<void> => {
  const [pullRequest] = ciZodSchemas.pullRequestArguments.parse(scriptArguments())
  const { headRefName, headRefOid, title } = scriptsZodSchemas.pullRequest.parse(
    JSON.parse(gh(["pr", "view", pullRequest, "--json", "headRefName,headRefOid,title"])),
  )
  const problems = subjectProblems(title.trim())
  const [problem] = problems

  if (problem) {
    refuse(`Pull request #${pullRequest} needs a conventional title:\n${problems.join("\n")}`)

    return
  }

  const [journey] = await wholeJourneys(`branch=${GITHUB.MAIN_BRANCH}`)

  if (journey && journey.conclusion !== GITHUB.CHECK.CONCLUSION.SUCCESS && !(await isRepaired(headRefOid))) {
    refuse(
      [
        `#${pullRequest} was not queued: the newest whole journey on ${GITHUB.MAIN_BRANCH} did not pass.`,
        journey.html_url,
        `If the cause is gone, run the journey on ${GITHUB.MAIN_BRANCH} again: gh workflow run journey.yml --ref ${GITHUB.MAIN_BRANCH} -f journey=all`,
        `If #${pullRequest} repairs the journey, run it on that branch: gh workflow run journey.yml --ref ${headRefName} -f journey=all`,
        `Run this command again once the journey has passed. See ${JOURNEY_DOCS}`,
      ].join("\n"),
    )

    return
  }

  const subject = squashTitle(title)

  if (subject !== title) {
    gh(["pr", "edit", pullRequest, "--title", subject])
  }

  gh(["pr", "merge", pullRequest, "--auto", "--squash"])
  process.stdout.write(`#${pullRequest} lands on main as "${subject} (#${pullRequest})" once the merge queue's checks pass.\n`)
}

await runProgramAsync({ main: enqueuePr, meta: import.meta })
