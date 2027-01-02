import { readFileSync } from "node:fs"
import { delimiter, dirname } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/issue-templates"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Programs } from "~/src/modules/_core/types/programs"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { workflowsZodSchemas } from "~/src/modules/_core/zod/workflows"

import { sectionProblems } from "~/src/lib/ci/issue-templates"
import { workflowPaths } from "~/src/lib/dependencies/github-actions"
import { runCommand, systemExecutable } from "~/src/lib/programs/executables"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

const WORKFLOW = readFileSync(".github/workflows/nightly-failure.yml", "utf8")
const REPOSITORY = `${GITHUB.REPOSITORY.OWNER}/${GITHUB.REPOSITORY.NAME}`
const RUN_ID = "51324620203"
const RUN_URL = `https://github.com/${REPOSITORY}/actions/runs/${RUN_ID}`
const FAILED_JOB = { conclusion: GITHUB.CHECK.CONCLUSION.FAILURE, name: "Journey on preview", url: `${RUN_URL}/job/2` }
const PASSED_JOB = { conclusion: GITHUB.CHECK.CONCLUSION.SUCCESS, name: "Name the Playwright image", url: `${RUN_URL}/job/1` }
const SKIPPED_JOB = { conclusion: GITHUB.CHECK.CONCLUSION.SKIPPED, name: "Compare the screenshots", url: `${RUN_URL}/job/3` }
const STOPPED_JOB = { ...FAILED_JOB, conclusion: GITHUB.CHECK.CONCLUSION.CANCELLED }
const CANCELLED_ANNOTATION = "ANNOTATIONS\nX The operation was canceled.\n"
const TIME_LIMIT_ANNOTATION = `${CANCELLED_ANNOTATION}X The job has exceeded the maximum execution time of 30m0s\n`
const JOURNEY_BUG = { number: 1200, title: "The scheduled run of Journey fails" }
const UPDATES_BUG = { number: 1201, title: "The scheduled run of Updates fails" }
const NEW_BUG = 1202
const ASSIGNEE = "pjborowiecki"
const EXTRA_SECTIONS = ["Scope of work", "Technical notes"]

const NIGHTLY_FAILURE = workflowsZodSchemas.nightlyFailureWorkflow.parse(parse(WORKFLOW))
const [REPORT_STEP] = NIGHTLY_FAILURE.jobs.report.steps

const scheduledWorkflows = (): string[] =>
  workflowPaths(".").flatMap((file) => {
    const workflow = workflowsZodSchemas.scheduledWorkflow.safeParse(parse(readFileSync(file, "utf8")))

    return workflow.success && GITHUB.WORKFLOW_EVENT.SCHEDULE in workflow.data.on ? [workflow.data.name] : []
  })

const reportRun = ({
  annotations = "",
  bugs = [],
  conclusion,
  event = GITHUB.WORKFLOW_EVENT.SCHEDULE,
  jobs = [PASSED_JOB, FAILED_JOB, SKIPPED_JOB],
}: {
  readonly annotations?: string
  readonly bugs?: readonly { readonly number: number; readonly title: string }[]
  readonly conclusion: string
  readonly event?: string
  readonly jobs?: readonly { readonly conclusion: string; readonly name: string; readonly url: string }[]
}): Programs["commandResult"] & { readonly calls: string[][] } => {
  const answers: readonly Testing["scriptedAnswer"][] = [
    {
      args: ["run", "view", RUN_ID, "--json"],
      stdout: { conclusion, event, jobs, url: RUN_URL, workflowName: "Journey" },
    },
    { args: ["run", "view", RUN_ID], stdout: annotations },
    { args: ["issue", "list"], stdout: bugs },
    {
      args: ["issue", "create"],
      stdout: `https://github.com/${REPOSITORY}/issues/${NEW_BUG}\n`,
    },
    { args: ["issue", "comment"] },
    { args: ["api"] },
  ]
  const gh = createScriptedExecutable({ answers, name: PROGRAMS.SYSTEM.GH })
  const result = runCommand({
    args: ["-e", "-c", REPORT_STEP.run],
    capture: true,
    command: systemExecutable({ name: "bash" }),
    env: {
      ...REPORT_STEP.env,
      GH_REPO: REPOSITORY,
      PATH: [dirname(gh.path), ...PROGRAMS.DIRECTORIES].join(delimiter),
      RUN: RUN_ID,
    },
  })

  return { ...result, calls: gh.calls() }
}

const writesOf = (calls: readonly string[][]): string[][] =>
  calls.filter(([command, action]) => command === "api" || action === "create" || action === "comment")

describe("the nightly failure workflow", () => {
  it("starts when a run of any workflow with a schedule ends, and by hand with the number of a run", () => {
    expect(NIGHTLY_FAILURE.on.workflow_run.types).toStrictEqual(["completed"])
    expect(new Set(NIGHTLY_FAILURE.on.workflow_run.workflows)).toStrictEqual(new Set(scheduledWorkflows()))
    expect(NIGHTLY_FAILURE.on[GITHUB.WORKFLOW_EVENT.MANUAL].inputs.run.required).toBe(true)
    expect(REPORT_STEP.env["RUN"]).toBe(`\${{ inputs.run || github.event.workflow_run.id }}`)
  })

  it("may only read runs and their annotations and write issues, reads no secret and never drops a waiting report", () => {
    expect(NIGHTLY_FAILURE.permissions).toStrictEqual({ actions: "read", checks: "read", issues: "write" })
    expect(WORKFLOW).not.toContain("secrets.")
    expect(NIGHTLY_FAILURE.concurrency).toMatchObject({ "cancel-in-progress": false, queue: "max" })
  })

  it("opens a bug that names the workflow and the failed jobs, links the run and has the sections of a bug, then sets its priority", () => {
    const { calls, status } = reportRun({ bugs: [UPDATES_BUG], conclusion: GITHUB.CHECK.CONCLUSION.FAILURE })
    const [created, prioritised] = workflowsZodSchemas.createdBug.parse(writesOf(calls))
    const body = testingZodSchemas.text.parse(created.at(-1))

    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
    expect(created.slice(0, -1)).toStrictEqual([
      "issue",
      "create",
      "--title",
      JOURNEY_BUG.title,
      "--type",
      "Bug",
      "--assignee",
      ASSIGNEE,
      "--label",
      "bug",
      "--label",
      "area: ci",
      "--label",
      "nightly-failure",
      "--body",
    ])

    const { acceptedSections = [], sections } = ISSUE_TEMPLATES.BUG
    const headings = [...sections, ...acceptedSections, ...EXTRA_SECTIONS].map((section) => `## ${section}`)

    expect(body.split("\n").filter((line) => line.startsWith("#"))).toStrictEqual(headings)
    expect(sectionProblems({ markdown: body, titles: [...sections, ...acceptedSections] })).toStrictEqual([])
    expect(body).toContain(`The scheduled run of the workflow Journey failed on main: ${RUN_URL}\n`)
    expect(body).toContain(`\n\n- [${FAILED_JOB.name}](${FAILED_JOB.url})\n\n`)
    expect(body).not.toContain(PASSED_JOB.name)
    expect(body).not.toContain(SKIPPED_JOB.name)
    expect(prioritised).toStrictEqual([
      "api",
      "--method",
      HTTP.METHOD.POST,
      `repos/${REPOSITORY}/issues/${NEW_BUG}/issue-field-values`,
      "--silent",
      "--field",
      "issue_field_values[][field_id]=46572355",
      "--raw-field",
      "issue_field_values[][value]=P1 Critical",
    ])
  })

  it("adds the next failed run of the workflow to its open bug and opens no second one", () => {
    const { calls, status } = reportRun({ bugs: [UPDATES_BUG, JOURNEY_BUG], conclusion: GITHUB.CHECK.CONCLUSION.FAILURE })

    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
    expect(writesOf(calls)).toStrictEqual([
      [
        "issue",
        "comment",
        String(JOURNEY_BUG.number),
        "--body",
        `The next scheduled run failed too: ${RUN_URL}\n\nFailed jobs:\n\n- [${FAILED_JOB.name}](${FAILED_JOB.url})`,
      ],
    ])
  })

  it("reports a run that reached its time limit, which GitHub records as cancelled", () => {
    const { calls } = reportRun({
      annotations: TIME_LIMIT_ANNOTATION,
      conclusion: GITHUB.CHECK.CONCLUSION.CANCELLED,
      jobs: [PASSED_JOB, STOPPED_JOB],
    })
    const [created] = workflowsZodSchemas.createdBug.parse(writesOf(calls))

    expect(created.at(-1)).toContain(`- [${STOPPED_JOB.name}](${STOPPED_JOB.url})`)
  })

  it("reports a run that GitHub could not start, which has no jobs", () => {
    const { calls } = reportRun({ conclusion: "startup_failure", jobs: [] })
    const [created] = workflowsZodSchemas.createdBug.parse(writesOf(calls))

    expect(created.at(-1)).toContain("- None: the run stopped before its first job.")
  })

  it.each([
    { name: "passed", run: { conclusion: GITHUB.CHECK.CONCLUSION.SUCCESS } },
    { name: "a person cancelled", run: { annotations: CANCELLED_ANNOTATION, conclusion: GITHUB.CHECK.CONCLUSION.CANCELLED } },
    { name: "was started by hand and failed", run: { conclusion: GITHUB.CHECK.CONCLUSION.FAILURE, event: GITHUB.WORKFLOW_EVENT.MANUAL } },
    {
      name: "was started by hand and reached its time limit",
      run: { annotations: TIME_LIMIT_ANNOTATION, conclusion: GITHUB.CHECK.CONCLUSION.CANCELLED, event: GITHUB.WORKFLOW_EVENT.MANUAL },
    },
  ])("writes nothing for a run that $name, and says so in the log", ({ run }) => {
    const { calls, status, stdout } = reportRun(run)

    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
    expect(writesOf(calls)).toStrictEqual([])
    expect(stdout).toContain(`Nothing to report: the outcome of run ${RUN_ID} is`)
  })
})
