import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

const CI_WORKFLOW = ".github/workflows/ci.yml"
const E2E_WORKFLOW = ".github/workflows/e2e-reusable.yml"
const DEPLOY_WORKFLOW = ".github/workflows/deploy-reusable.yml"
const MAIN_WORKFLOW = ".github/workflows/deploy.yml"

const TESTED_COMMAND = 'bun src/platform/ci/output-merge-group-tested.ts "$GITHUB_SHA" "$GITHUB_REF" >> "$GITHUB_OUTPUT"'
const TESTED = "needs.tested.outputs.tested"
const TESTED_OUTPUT = `\${{ ${TESTED} }}`
const WHEN_TESTED = `\${{ ${TESTED} == 'true' }}`
const WHEN_NOT_TESTED = `\${{ ${TESTED} != 'true' }}`
const CANCELLED = "cancelled()"
const NOT_CANCELLED = `\${{ !${CANCELLED} }}`
const UNLESS_TESTED = `\${{ !${CANCELLED} && ${TESTED} != 'true' }}`
const PASS_TESTED = 'if [[ "$TESTED" == "true" ]]; then'
const READ_RESULTS = '"$CHECK_RESULT" != "success"'
const UPLOADS_NOTHING = /!inputs\.already-uploaded|!inputs\.upload\b|inputs\.target == 'production'|github\.event\.pull_request\.number/u
const WEIGHTS = /^[1-9]\d*(?::[1-9]\d*)*$/u

const stepSchema = zod.looseObject({ if: zod.string().default(""), run: zod.string().default("") })
const stepsSchema = zod.array(stepSchema).default([])
const jobSchema = zod.looseObject({ steps: stepsSchema })
const workflowSchema = zod.object({ jobs: zod.record(zod.string(), jobSchema) })
const matrixSchema = zod.object({ shard: zod.array(zod.number()) })
const shardsSchema = zod.object({ matrix: matrixSchema })
const weightsSchema = zod.object({ PWTEST_SHARD_WEIGHTS: zod.string().regex(WEIGHTS) })
const weightedStepSchema = zod.object({ env: weightsSchema })

const jobOf = ({ id, workflow }: { readonly id: string; readonly workflow: string }): zod.infer<typeof jobSchema> => {
  const { jobs } = workflowSchema.parse(parse(readFileSync(workflow, "utf8")))

  return jobSchema.parse(jobs[id])
}

describe("code that the pull request already tested", () => {
  it("is recognised once, by a job of the merge queue alone that may only read", () => {
    const tested = jobOf({ id: "tested", workflow: CI_WORKFLOW })

    expect(tested["if"]).toBe("github.event_name == 'merge_group'")
    expect(tested["permissions"]).toStrictEqual({ checks: "read", contents: "read" })
    expect(tested.steps.map(({ run }) => run)).toContain(TESTED_COMMAND)
  })

  it.each(["check", "test", "features", "sonarqube", "sbom"])(
    "skips the %s job, which runs in every other case, a failed or skipped lookup included",
    (id) => {
      expect(jobOf({ id, workflow: CI_WORKFLOW })).toMatchObject({ if: UNLESS_TESTED, needs: "tested" })
    },
  )

  it("passes the required check of those jobs before it reads their results", () => {
    const verify = jobOf({ id: "verify", workflow: CI_WORKFLOW })
    const script = verify.steps.map(({ run }) => run).join("\n")

    expect(verify).toMatchObject({ env: { TESTED: TESTED_OUTPUT }, if: NOT_CANCELLED })
    expect(script).toContain(PASS_TESTED)
    expect(script.indexOf(PASS_TESTED)).toBeLessThan(script.indexOf(READ_RESULTS))
  })

  it.each([
    { browser: "chromium", id: "e2e" },
    { browser: "webkit", id: "e2e-webkit" },
  ])(
    "passes the required $browser check without running its specs, which run everywhere else, pull requests included",
    ({ browser, id }) => {
      expect(jobOf({ id, workflow: CI_WORKFLOW })).toMatchObject({
        if: NOT_CANCELLED,
        needs: "tested",
        with: { browser, "run-specs": WHEN_NOT_TESTED },
      })
    },
  )

  it("passes the required upload check in the job that uploads, whose other steps then do nothing", () => {
    const [passed, ...others] = jobOf({ id: "deploy", workflow: DEPLOY_WORKFLOW }).steps

    expect(jobOf({ id: "upload", workflow: CI_WORKFLOW })).toMatchObject({ with: { "already-uploaded": WHEN_TESTED } })
    expect(passed).toMatchObject({ if: "inputs.already-uploaded" })
    expect(others.map((step) => step.if).filter((condition) => !UPLOADS_NOTHING.test(condition))).toStrictEqual([])
  })

  it("is looked up with a permission that the workflow calling the checks on main grants", () => {
    expect(jobOf({ id: "checks", workflow: MAIN_WORKFLOW })).toMatchObject({ permissions: { checks: "read" } })
  })
})

describe("the browser test shards", () => {
  it("each have a weight, so that they take about the same time instead of holding the same number of tests", () => {
    const { steps, strategy } = jobOf({ id: "shard", workflow: E2E_WORKFLOW })
    const { matrix } = shardsSchema.parse(strategy)
    const { env } = weightedStepSchema.parse(steps.find(({ run }) => run.includes("playwright test")))

    expect(env.PWTEST_SHARD_WEIGHTS.split(":")).toHaveLength(matrix.shard.length)
  })
})
