import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

const WORKFLOW_FILE = ".github/workflows/human-review.yml"
const WORKFLOW = readFileSync(WORKFLOW_FILE, "utf8")
const CHECK_NAME = "Human review label"
const CHECKOUT_ACTION = "actions/checkout@"
const PULL_REQUEST_EVENT = "github.event_name == 'pull_request_target'"
const MERGE_GROUP_EVENT = "github.event_name == 'merge_group'"
const DEFAULT_BRANCH = `\${{ github.event.repository.default_branch }}`

const stepSchema = zod.looseObject({
  if: zod.string(),
  uses: zod.string().optional(),
  with: zod.record(zod.string(), zod.unknown()).optional(),
})
const jobSchema = zod.looseObject({ name: zod.string(), steps: zod.array(stepSchema) })
const workflowSchema = zod.object({
  jobs: zod.object({ label: jobSchema }),
  on: zod.record(zod.string(), zod.unknown()),
  permissions: zod.record(zod.string(), zod.string()),
})

const { jobs, on, permissions } = workflowSchema.parse(parse(WORKFLOW))
const { steps } = jobs.label

describe(WORKFLOW_FILE, () => {
  it("runs for pull requests with the default branch's copy of the workflow, and reports the check in the merge queue's groups", () => {
    expect(Object.keys(on)).toStrictEqual(["pull_request_target", "merge_group"])
    expect(jobs.label.name).toBe(CHECK_NAME)
  })

  it("checks out the default branch, never the pull request's code, and may only read", () => {
    const checkouts = steps.filter(({ uses = "" }) => uses.startsWith(CHECKOUT_ACTION))

    expect(checkouts.map((step) => step.with?.["ref"])).toStrictEqual([DEFAULT_BRANCH])
    expect(WORKFLOW).not.toContain("pull_request.head")
    expect(permissions).toStrictEqual({ contents: "read", "pull-requests": "read" })
  })

  it("passes a merge group at once, since the queue takes only pull requests that passed, and runs every other step for a pull request", () => {
    const [first, ...rest] = steps.map((step) => step.if)

    expect(first).toBe(MERGE_GROUP_EVENT)
    expect(rest.filter((condition) => condition !== PULL_REQUEST_EVENT)).toStrictEqual([])
  })
})
