import { readFileSync } from "node:fs"
import { delimiter, dirname, join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

import {
  FAILURE_EXIT_CODE,
  SUCCESS_EXIT_CODE,
  SYSTEM_DIRECTORIES,
  SYSTEM_EXECUTABLE,
  runCommand,
  systemExecutable,
} from "~/src/platform/executables"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { type ScriptedAnswer, createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

const PULL_REQUEST_WORKFLOW = ".github/workflows/pull-request-template.yml"
const ISSUE_WORKFLOW = ".github/workflows/issue-template.yml"
const DEPLOY_WORKFLOW = ".github/workflows/deploy-reusable.yml"
const CI_WORKFLOW = ".github/workflows/ci.yml"
const MAIN_WORKFLOW = ".github/workflows/deploy.yml"
const OUTPUT_FILE = "output.txt"
const CHECKOUT_ACTION = "actions/checkout@"
const CHECKED = "env.CHECKED == 'true'"
const UNCHECKED = "env.CHECKED != 'true'"
const REPOSITORY = "someone/copy-of-saasyland.com"
const PREVIEW_DEPLOYMENTS = ["api", `repos/${REPOSITORY}/deployments?environment=Preview&per_page=1`, "--jq", "length"]
const TOKEN = `\${{ github.token }}`

const stepSchema = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  run: zod.string().optional(),
  uses: zod.string().optional(),
  with: zod.record(zod.string(), zod.unknown()).optional(),
})
const jobSchema = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  name: zod.string(),
  permissions: zod.record(zod.string(), zod.string()),
  steps: zod.array(stepSchema),
})
const workflowSchema = zod.object({
  concurrency: zod.record(zod.string(), zod.unknown()),
  jobs: zod.object({ template: jobSchema }),
  on: zod.record(zod.string(), zod.unknown()),
  permissions: zod.record(zod.string(), zod.string()),
})

const credentialsStepSchema = zod.looseObject({
  env: zod.record(zod.string(), zod.unknown()).optional(),
  id: zod.string().optional(),
  name: zod.string(),
  run: zod.string().optional(),
})
const deployJobSchema = zod.looseObject({ steps: zod.array(credentialsStepSchema) })
const deployWorkflowSchema = zod.object({ jobs: zod.object({ deploy: deployJobSchema }) })
const permissionsSchema = zod.record(zod.string(), zod.string())
const callingJobSchema = zod.looseObject({ permissions: permissionsSchema.optional() })
const callingWorkflowSchema = zod.object({ jobs: zod.record(zod.string(), callingJobSchema) })

const deploySteps = (): zod.infer<typeof deployJobSchema>["steps"] =>
  deployWorkflowSchema.parse(parse(readFileSync(DEPLOY_WORKFLOW, "utf8"))).jobs.deploy.steps

const jobPermissionsOf = (file: string): Map<string, Readonly<Record<string, string>>> => {
  const { jobs } = callingWorkflowSchema.parse(parse(readFileSync(file, "utf8")))

  return new Map(Object.entries(jobs).map(([id, { permissions = {} }]) => [id, permissions]))
}

const validateCredentials = ({
  account = "",
  deployments,
  token = "",
  upload,
}: {
  readonly account?: string
  readonly deployments?: Omit<ScriptedAnswer, "args">
  readonly token?: string
  readonly upload: string
}): { readonly output: string; readonly status: number } => {
  const script = zod.string().parse(deploySteps().find(({ id }) => id === "credentials")?.run)
  const file = join(createContentDirectory({ [OUTPUT_FILE]: "" }), OUTPUT_FILE)
  const answers = [deployments].flatMap((answer) => (answer ? [{ ...answer, args: PREVIEW_DEPLOYMENTS }] : []))
  const gh = createScriptedExecutable({ answers, name: SYSTEM_EXECUTABLE.GH })
  const { status } = runCommand({
    args: ["-e", "-c", script],
    capture: true,
    command: systemExecutable({ name: "bash" }),
    env: {
      CLOUDFLARE_ACCOUNT_ID: account,
      CLOUDFLARE_API_TOKEN: token,
      DEPLOY_TARGET: "preview",
      GITHUB_OUTPUT: file,
      GITHUB_REPOSITORY: REPOSITORY,
      PATH: [dirname(gh.path), ...SYSTEM_DIRECTORIES].join(delimiter),
      UPLOAD: upload,
    },
  })

  return { output: readFileSync(file, "utf8"), status }
}

const workflowOf = (file: string): zod.infer<typeof workflowSchema> => workflowSchema.parse(parse(readFileSync(file, "utf8")))

const checkoutOptionsOf = (file: string): unknown[] =>
  workflowOf(file)
    .jobs.template.steps.filter(({ uses = "" }) => uses.startsWith(CHECKOUT_ACTION))
    .map((step) => step.with)

describe("the Pull request template workflow", () => {
  const { jobs, on, permissions } = workflowOf(PULL_REQUEST_WORKFLOW)
  const { env, name, steps } = jobs.template
  const [first, ...rest] = steps

  it("runs the copy on main whenever the description or the commits of a pull request change, and reports in the merge queue", () => {
    expect(name).toBe("Pull request template")
    expect(on).toStrictEqual({
      merge_group: null,
      pull_request_target: {
        branches: [GITHUB_MAIN_BRANCH],
        types: ["opened", "edited", "synchronize", "reopened", "ready_for_review"],
      },
    })
  })

  it("checks out the default branch, never the pull request's code, and may write nothing", () => {
    expect(checkoutOptionsOf(PULL_REQUEST_WORKFLOW)).toStrictEqual([{ "persist-credentials": false }])
    expect(readFileSync(PULL_REQUEST_WORKFLOW, "utf8")).not.toContain("pull_request.head")
    expect(permissions).toStrictEqual({ contents: "read" })
    expect(jobs.template.permissions).toStrictEqual({ contents: "read", issues: "read", "pull-requests": "read" })
  })

  it("passes a merge group, and every pull request while the repository variable turns the checks off", () => {
    expect(env).toStrictEqual({
      CHECKED: `\${{ github.event_name == 'pull_request_target' && vars.TEMPLATE_CHECKS != 'off' }}`,
    })
    expect(first?.if).toBe(UNCHECKED)
    expect(rest.filter((step) => step.if !== CHECKED)).toStrictEqual([])
  })

  it("gives the program the number of the pull request, and none of its text", () => {
    const verify = steps.find(({ run }) => run === "bun src/platform/ci/verify-pull-request-template.ts")

    expect(verify?.env).toStrictEqual({ GH_TOKEN: TOKEN, PULL_REQUEST: `\${{ github.event.pull_request.number }}` })
  })
})

describe("the Issue template workflow", () => {
  const { concurrency, jobs, on, permissions } = workflowOf(ISSUE_WORKFLOW)

  it("runs when an issue is opened, edited, or gets another label or type, and by hand after a change of its parent", () => {
    expect(on).toMatchObject({
      issues: { types: ["opened", "edited", "reopened", "labeled", "unlabeled", "typed", "untyped"] },
      workflow_dispatch: { inputs: { issue: { required: true } } },
    })
  })

  it("finishes the run of a new issue before the next one, because only that run sees that the issue is new", () => {
    expect(concurrency).toMatchObject({ "cancel-in-progress": false, queue: "max" })
  })

  it("may write only to issues, and is off when the repository variable says so", () => {
    expect(checkoutOptionsOf(ISSUE_WORKFLOW)).toStrictEqual([{ "persist-credentials": false }])
    expect(permissions).toStrictEqual({ contents: "read" })
    expect(jobs.template.permissions).toStrictEqual({ contents: "read", issues: "write" })
    expect(jobs.template.if).toBe("vars.TEMPLATE_CHECKS != 'off'")
  })

  it("gives the program the number of the issue, and none of its text", () => {
    const report = jobs.template.steps.find(({ run }) => run === "bun src/platform/ci/report-issue-template.ts")

    expect(report?.env).toStrictEqual({
      ACTION: `\${{ github.event.action }}`,
      GH_TOKEN: TOKEN,
      ISSUE: `\${{ github.event.issue.number || inputs.issue }}`,
    })
  })
})

describe("the credentials of the deploy workflow", () => {
  it("passes the upload of a repository without Cloudflare credentials that has never deployed, and says that it built nothing", () => {
    expect(validateCredentials({ deployments: { stdout: "0" }, upload: "true" })).toStrictEqual({
      output: "configured=false\n",
      status: SUCCESS_EXIT_CODE,
    })
  })

  it.each([
    ["an upload with only one of the two credentials", { token: "token", upload: "true" }],
    ["an upload that lost its credentials, in a repository that has deployed before", { deployments: { stdout: "1" }, upload: "true" }],
    ["an upload when GitHub does not say whether the repository has deployed", { deployments: { status: 1 }, upload: "true" }],
    ["a deploy without credentials", { upload: "false" }],
  ])("fails %s", (_run, credentials) => {
    expect(validateCredentials(credentials)).toStrictEqual({ output: "", status: FAILURE_EXIT_CODE })
  })

  it("gives the token only to the step that reads the deployments and to the one that writes the preview", () => {
    const holders = deploySteps().filter(({ env = {} }) => Object.values(env).includes(TOKEN))

    expect(holders.map(({ name }) => name)).toStrictEqual([
      "Validate deployment credentials",
      "Write the preview into the pull request description",
    ])
  })

  it("asks in the upload job for no permission that the deploy of main does not pass on to the checks", () => {
    const permissions = { contents: "read", deployments: "read", "pull-requests": "write" }

    expect(jobPermissionsOf(CI_WORKFLOW).get("upload")).toStrictEqual(permissions)
    expect(jobPermissionsOf(MAIN_WORKFLOW).get("checks")).toMatchObject(permissions)
  })

  it.each(["true", "false"])("continues with both credentials when the upload input is %s", (upload) => {
    expect(validateCredentials({ account: "account", token: "token", upload })).toStrictEqual({
      output: "configured=true\n",
      status: SUCCESS_EXIT_CODE,
    })
  })
})
