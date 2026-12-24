import { readFileSync } from "node:fs"
import { delimiter, dirname } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

import {
  type CommandResult,
  SUCCESS_EXIT_CODE,
  SYSTEM_DIRECTORIES,
  SYSTEM_EXECUTABLE,
  runCommand,
  systemExecutable,
} from "~/src/platform/executables"
import { sectionProblems } from "~/src/platform/issue-templates"
import { type ScriptedAnswer, createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"
import { workflowPaths } from "~/src/platform/toolchain/github-actions"

import { GITHUB_CHECK_CONCLUSION, GITHUB_REPOSITORY } from "~/src/integrations/github/github.constants"

import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/template-sections"

const WORKFLOW = readFileSync(".github/workflows/nightly-failure.yml", "utf8")
const REPOSITORY = `${GITHUB_REPOSITORY.OWNER}/${GITHUB_REPOSITORY.NAME}`
const SCHEDULE_EVENT = "schedule"
const MANUAL_EVENT = "workflow_dispatch"
const RUN_ID = "51324620203"
const RUN_URL = `https://github.com/${REPOSITORY}/actions/runs/${RUN_ID}`
const FAILED_JOB = { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: "Journey on preview", url: `${RUN_URL}/job/2` }
const PASSED_JOB = { conclusion: GITHUB_CHECK_CONCLUSION.SUCCESS, name: "Name the Playwright image", url: `${RUN_URL}/job/1` }
const SKIPPED_JOB = { conclusion: GITHUB_CHECK_CONCLUSION.SKIPPED, name: "Compare the screenshots", url: `${RUN_URL}/job/3` }
const STOPPED_JOB = { ...FAILED_JOB, conclusion: GITHUB_CHECK_CONCLUSION.CANCELLED }
const CANCELLED_ANNOTATION = "ANNOTATIONS\nX The operation was canceled.\n"
const TIME_LIMIT_ANNOTATION = `${CANCELLED_ANNOTATION}X The job has exceeded the maximum execution time of 30m0s\n`
const JOURNEY_BUG = { number: 1200, title: "The scheduled run of Journey fails" }
const UPDATES_BUG = { number: 1201, title: "The scheduled run of Updates fails" }
const NEW_BUG = 1202
const ASSIGNEE = "pjborowiecki"
const EXTRA_SECTIONS = ["Scope of work", "Technical notes"]

const scheduledWorkflowSchema = zod.object({ name: zod.string(), on: zod.looseObject({ [SCHEDULE_EVENT]: zod.unknown() }) })
const reportStepSchema = zod.object({ env: zod.record(zod.string(), zod.coerce.string()), run: zod.string() })
const jobSchema = zod.object({ steps: zod.tuple([reportStepSchema]) })
const manualInputSchema = zod.looseObject({ required: zod.boolean() })
const manualStartSchema = zod.object({ inputs: zod.object({ run: manualInputSchema }) })
const runEndSchema = zod.object({ types: zod.array(zod.string()), workflows: zod.array(zod.string()) })
const workflowSchema = zod.object({
  concurrency: zod.record(zod.string(), zod.unknown()),
  jobs: zod.object({ report: jobSchema }),
  on: zod.strictObject({ [MANUAL_EVENT]: manualStartSchema, workflow_run: runEndSchema }),
  permissions: zod.record(zod.string(), zod.string()),
})

const NIGHTLY_FAILURE = workflowSchema.parse(parse(WORKFLOW))
const [REPORT_STEP] = NIGHTLY_FAILURE.jobs.report.steps

const scheduledWorkflows = (): string[] =>
  workflowPaths(".").flatMap((file) => {
    const workflow = scheduledWorkflowSchema.safeParse(parse(readFileSync(file, "utf8")))

    return workflow.success && SCHEDULE_EVENT in workflow.data.on ? [workflow.data.name] : []
  })

interface ReportedRun {
  readonly annotations?: string
  readonly bugs?: readonly { readonly number: number; readonly title: string }[]
  readonly conclusion: string
  readonly event?: string
  readonly jobs?: readonly { readonly conclusion: string; readonly name: string; readonly url: string }[]
}

const reportRun = ({
  annotations = "",
  bugs = [],
  conclusion,
  event = SCHEDULE_EVENT,
  jobs = [PASSED_JOB, FAILED_JOB, SKIPPED_JOB],
}: ReportedRun): CommandResult & { readonly calls: string[][] } => {
  const answers: readonly ScriptedAnswer[] = [
    {
      args: ["run", "view", RUN_ID, "--json"],
      stdout: JSON.stringify({ conclusion, event, jobs, url: RUN_URL, workflowName: "Journey" }),
    },
    { args: ["run", "view", RUN_ID], stdout: annotations },
    { args: ["issue", "list"], stdout: JSON.stringify(bugs) },
    {
      args: ["issue", "create"],
      stdout: `https://github.com/${REPOSITORY}/issues/${String(NEW_BUG)}\n`,
    },
    { args: ["issue", "comment"] },
    { args: ["api"] },
  ]
  const gh = createScriptedExecutable({ answers, name: SYSTEM_EXECUTABLE.GH })
  const result = runCommand({
    args: ["-e", "-c", REPORT_STEP.run],
    capture: true,
    command: systemExecutable({ name: "bash" }),
    env: {
      ...REPORT_STEP.env,
      GH_REPO: REPOSITORY,
      PATH: [dirname(gh.path), ...SYSTEM_DIRECTORIES].join(delimiter),
      RUN: RUN_ID,
    },
  })

  return { ...result, calls: gh.calls() }
}

const writesOf = (calls: readonly string[][]): string[][] =>
  calls.filter(([command, action]) => command === "api" || action === "create" || action === "comment")

const createdBugSchema = zod.tuple([zod.array(zod.string()), zod.array(zod.string())])

describe("the nightly failure workflow", () => {
  it("starts when a run of any workflow with a schedule ends, and by hand with the number of a run", () => {
    expect(NIGHTLY_FAILURE.on.workflow_run.types).toStrictEqual(["completed"])
    expect(new Set(NIGHTLY_FAILURE.on.workflow_run.workflows)).toStrictEqual(new Set(scheduledWorkflows()))
    expect(NIGHTLY_FAILURE.on[MANUAL_EVENT].inputs.run.required).toBe(true)
    expect(REPORT_STEP.env["RUN"]).toBe(`\${{ inputs.run || github.event.workflow_run.id }}`)
  })

  it("may only read runs and their annotations and write issues, reads no secret and never drops a waiting report", () => {
    expect(NIGHTLY_FAILURE.permissions).toStrictEqual({ actions: "read", checks: "read", issues: "write" })
    expect(WORKFLOW).not.toContain("secrets.")
    expect(NIGHTLY_FAILURE.concurrency).toMatchObject({ "cancel-in-progress": false, queue: "max" })
  })

  it("opens a bug that names the workflow and the failed jobs, links the run and has the sections of a bug, then sets its priority", () => {
    const { calls, status } = reportRun({ bugs: [UPDATES_BUG], conclusion: GITHUB_CHECK_CONCLUSION.FAILURE })
    const [created, prioritised] = createdBugSchema.parse(writesOf(calls))
    const body = zod.string().parse(created.at(-1))

    expect(status).toBe(SUCCESS_EXIT_CODE)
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
      "POST",
      `repos/${REPOSITORY}/issues/${String(NEW_BUG)}/issue-field-values`,
      "--silent",
      "--field",
      "issue_field_values[][field_id]=46572355",
      "--raw-field",
      "issue_field_values[][value]=P1 Critical",
    ])
  })

  it("adds the next failed run of the workflow to its open bug and opens no second one", () => {
    const { calls, status } = reportRun({ bugs: [UPDATES_BUG, JOURNEY_BUG], conclusion: GITHUB_CHECK_CONCLUSION.FAILURE })

    expect(status).toBe(SUCCESS_EXIT_CODE)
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
      conclusion: GITHUB_CHECK_CONCLUSION.CANCELLED,
      jobs: [PASSED_JOB, STOPPED_JOB],
    })
    const [created] = createdBugSchema.parse(writesOf(calls))

    expect(created.at(-1)).toContain(`- [${STOPPED_JOB.name}](${STOPPED_JOB.url})`)
  })

  it("reports a run that GitHub could not start, which has no jobs", () => {
    const { calls } = reportRun({ conclusion: "startup_failure", jobs: [] })
    const [created] = createdBugSchema.parse(writesOf(calls))

    expect(created.at(-1)).toContain("- None: the run stopped before its first job.")
  })

  it.each([
    { name: "passed", run: { conclusion: GITHUB_CHECK_CONCLUSION.SUCCESS } },
    { name: "a person cancelled", run: { annotations: CANCELLED_ANNOTATION, conclusion: GITHUB_CHECK_CONCLUSION.CANCELLED } },
    { name: "was started by hand and failed", run: { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, event: MANUAL_EVENT } },
    {
      name: "was started by hand and reached its time limit",
      run: { annotations: TIME_LIMIT_ANNOTATION, conclusion: GITHUB_CHECK_CONCLUSION.CANCELLED, event: MANUAL_EVENT },
    },
  ])("writes nothing for a run that $name, and says so in the log", ({ run }) => {
    const { calls, status, stdout } = reportRun(run)

    expect(status).toBe(SUCCESS_EXIT_CODE)
    expect(writesOf(calls)).toStrictEqual([])
    expect(stdout).toContain(`Nothing to report: the outcome of run ${RUN_ID} is`)
  })
})
