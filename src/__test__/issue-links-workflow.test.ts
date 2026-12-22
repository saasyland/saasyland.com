import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

const WORKFLOW_FILE = ".github/workflows/issue-links.yml"
const CHECK_NAME = "Issue links"
const CHECKOUT_ACTION = "actions/checkout@"
const VERIFY_COMMAND = "bun src/platform/ci/verify-issue-links.ts"
const READ = "read"

const stepSchema = zod.looseObject({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  run: zod.string().optional(),
  uses: zod.string().optional(),
  with: zod.record(zod.string(), zod.unknown()).optional(),
})
const jobSchema = zod.looseObject({
  if: zod.string().optional(),
  name: zod.string(),
  permissions: zod.record(zod.string(), zod.string()),
  steps: zod.array(stepSchema),
})
const pullRequestTriggerSchema = zod.object({ branches: zod.array(zod.string()), types: zod.array(zod.string()) })
const workflowSchema = zod.object({
  jobs: zod.object({ links: jobSchema }),
  on: zod.object({ merge_group: zod.null(), pull_request: pullRequestTriggerSchema }),
  permissions: zod.record(zod.string(), zod.string()),
})

const { jobs, on, permissions } = workflowSchema.parse(parse(readFileSync(WORKFLOW_FILE, "utf8")))
const { links } = jobs

describe("the Issue links workflow", () => {
  it("runs under the name of the required check whenever the title, description, base or commits of a pull request into main change", () => {
    expect(links.name).toBe(CHECK_NAME)
    expect(on.pull_request).toStrictEqual({
      branches: [GITHUB_MAIN_BRANCH],
      types: ["opened", "edited", "synchronize", "reopened", "ready_for_review"],
    })
  })

  it("runs the same check in the merge queue, without a step that is skipped", () => {
    expect([links, ...links.steps].filter((part) => "if" in part)).toStrictEqual([])
  })

  it("reads the repository, its issues and its pull requests, and may write nothing", () => {
    const checkouts = links.steps.filter(({ uses = "" }) => uses.startsWith(CHECKOUT_ACTION))

    expect(checkouts.map((step) => step.with)).toStrictEqual([{ "persist-credentials": false }])
    expect(permissions).toStrictEqual({ contents: READ })
    expect(links.permissions).toStrictEqual({ contents: READ, issues: READ, "pull-requests": READ })
  })

  it("gives the program the token through the environment and nothing in the command", () => {
    const verify = links.steps.find((step) => step.run === VERIFY_COMMAND)

    expect(verify?.env).toStrictEqual({ GH_TOKEN: `\${{ github.token }}` })
  })
})
