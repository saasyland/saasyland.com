import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { commitHashSchema, githubApi } from "~/src/platform/commit-checks"
import { decoratedSubject, subjectProblems } from "~/src/platform/commit-message"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgramAsync, scriptArguments, systemExecutable } from "~/src/platform/executables"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

import { attemptAsync } from "~/src/lib/result"

export const WHOLE_JOURNEY = "Journey (all)"

const JOURNEY_DOCS = "content/docs/testing/journey-suite.en-US.mdx#when-the-journey-fails"

const argumentsSchema = zod.tuple([zod.string().regex(/^[1-9]\d*$/u)])
const pullRequestSchema = zod.object({ headRefName: zod.string(), headRefOid: commitHashSchema, title: zod.string() })
const journeySchema = zod.object({
  conclusion: zod.string(),
  display_title: zod.string(),
  html_url: zod.url(),
  run_started_at: zod.iso.datetime(),
})
const journeysSchema = zod.object({ workflow_runs: zod.array(journeySchema) })

const gh = (args: readonly string[]): string =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GH }), args, { encoding: "utf8" }).trim()

export const squashTitle = (title: string): string => decoratedSubject(title.trim())

const wholeJourneys = async (filter: string): Promise<zod.infer<typeof journeySchema>[]> => {
  const listed = await attemptAsync(async () =>
    journeysSchema.parse(
      await githubApi([`repos/{owner}/{repo}/actions/workflows/journey.yml/runs?${filter}&status=completed&per_page=100`]),
    ),
  )

  if (listed.ok) {
    return listed.value.workflow_runs
      .filter((run) => run.display_title === WHOLE_JOURNEY)
      .toSorted((first, second) => second.run_started_at.localeCompare(first.run_started_at))
  }

  throw new Error("Nothing was queued: GitHub did not say whether the journey passed. Try again once it answers.", {
    cause: listed.error,
  })
}

const failedJourneyOnMain = async (): Promise<string> => {
  const [newest] = await wholeJourneys(`branch=${GITHUB_MAIN_BRANCH}`)

  if (!newest || newest.conclusion === GITHUB_CHECK_CONCLUSION.SUCCESS) {
    return ""
  }

  return newest.html_url
}

const isRepaired = async (commit: string): Promise<boolean> => {
  const [newest] = await wholeJourneys(`head_sha=${commit}`)

  return newest?.conclusion === GITHUB_CHECK_CONCLUSION.SUCCESS
}

const refuse = (reason: string): void => {
  process.stderr.write(`${reason}\n`)
  process.exitCode = FAILURE_EXIT_CODE
}

export const enqueuePr = async (): Promise<void> => {
  const [pullRequest] = argumentsSchema.parse(scriptArguments())
  const { headRefName, headRefOid, title } = pullRequestSchema.parse(
    JSON.parse(gh(["pr", "view", pullRequest, "--json", "headRefName,headRefOid,title"])),
  )
  const problems = subjectProblems(title.trim())

  if (problems.length > 0) {
    refuse(`Pull request #${pullRequest} needs a conventional title:\n${problems.join("\n")}`)

    return
  }

  const failedJourney = await failedJourneyOnMain()

  if (failedJourney.length > 0 && !(await isRepaired(headRefOid))) {
    refuse(
      [
        `#${pullRequest} was not queued: the newest whole journey on ${GITHUB_MAIN_BRANCH} did not pass.`,
        failedJourney,
        `If the cause is gone, run the journey on ${GITHUB_MAIN_BRANCH} again: gh workflow run journey.yml --ref ${GITHUB_MAIN_BRANCH} -f journey=all`,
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
