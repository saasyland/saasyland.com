import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"

import { workflowsZodSchemas } from "~/src/modules/_core/zod/workflows"

const WORKFLOW_FILE = ".github/workflows/human-review.yml"
const WORKFLOW = readFileSync(WORKFLOW_FILE, "utf8")
const CHECK_NAME = "Human review label"
const CHECKOUT_ACTION = "actions/checkout@"
const PULL_REQUEST_EVENT = "github.event_name == 'pull_request_target'"
const MERGE_GROUP_EVENT = "github.event_name == 'merge_group'"

const VERIFY_COMMAND = 'bun src/lib/ci/verify-human-review.ts "$RUNNER_TEMP/changed-files.txt"'

const { jobs, on, permissions } = workflowsZodSchemas.humanReviewWorkflow.parse(parse(WORKFLOW))
const { steps } = jobs.label

describe(WORKFLOW_FILE, () => {
  it("runs for pull requests with the default branch's copy of the workflow, and reports the check in the merge queue's groups", () => {
    expect(Object.keys(on)).toStrictEqual(["pull_request_target", "merge_group"])
    expect(jobs.label.name).toBe(CHECK_NAME)
  })

  it("checks out the default branch, never the pull request's code, and may write only to pull requests, to remove a stale label", () => {
    const checkouts = steps.filter(({ uses = "" }) => uses.startsWith(CHECKOUT_ACTION))

    expect(checkouts.map((step) => step.with)).toStrictEqual([{ "persist-credentials": false }])
    expect(WORKFLOW).not.toContain("pull_request.head")
    expect(permissions).toStrictEqual({ contents: "read" })
    expect(jobs.label.permissions).toStrictEqual({ contents: "read", "pull-requests": "write" })
  })

  it("passes the event's action, labels and number to the program through the environment, never into the command", () => {
    const verify = steps.find((step) => step.run === VERIFY_COMMAND)

    expect(verify?.env).toStrictEqual({
      ACTION: `\${{ github.event.action }}`,
      GH_TOKEN: `\${{ github.token }}`,
      LABELS: `\${{ toJSON(github.event.pull_request.labels.*.name) }}`,
      PULL_REQUEST: `\${{ github.event.pull_request.number }}`,
    })
  })

  it("passes a merge group at once, since the queue takes only pull requests that passed, and runs every other step for a pull request", () => {
    const [first, ...rest] = steps.map((step) => step.if)

    expect(first).toBe(MERGE_GROUP_EVENT)
    expect(rest.filter((condition) => condition !== PULL_REQUEST_EVENT)).toStrictEqual([])
  })
})
