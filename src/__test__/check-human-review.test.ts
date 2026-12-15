import { describe, expect, it } from "vite-plus/test"

import { HUMAN_REVIEW_LABEL, HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

import { checkHumanReview, isHumanReviewPath } from "~/scripts/check-human-review"

const MIGRATION = "src/integrations/drizzle-orm/migrations/0042_orders.sql"
const CHECK_SCRIPT = "scripts/check-content.ts"
const LOCAL_ENVIRONMENT = ".env.production"
const CLI_ROUTE = "src/routes/api/cli.v1.activate.ts"
const ORDINARY = "src/lib/cn.ts"

describe("isHumanReviewPath", () => {
  it("matches a file under a listed folder and a file that a listed pattern names", () => {
    expect(
      [MIGRATION, CHECK_SCRIPT, LOCAL_ENVIRONMENT, CLI_ROUTE, "vite.config.ts"].filter((file) => !isHumanReviewPath(file)),
    ).toStrictEqual([])
  })

  it("leaves every other file alone, including one whose name only starts like a listed folder", () => {
    expect([ORDINARY, "src/integrations/polar-docs.md", "scripts/checks.ts"].filter((file) => isHumanReviewPath(file))).toStrictEqual([])
  })

  it("matches every listed path, so the list holds no pattern that can never match", () => {
    const examples = HUMAN_REVIEW_PATHS.map((path) => path.replace("*", "example").replace(/\/$/u, "/example.ts"))

    expect(examples.filter((file) => !isHumanReviewPath(file))).toStrictEqual([])
  })
})

describe("checkHumanReview", () => {
  it("passes a pull request that changes no path under human review", () => {
    expect(checkHumanReview({ files: [ORDINARY], labels: [] })).toStrictEqual({
      message: "This pull request changes no path under human review.",
      passed: true,
    })
  })

  it("fails a change to a path under human review until a person adds the label, and names each path once", () => {
    const files = [CHECK_SCRIPT, ORDINARY, MIGRATION, CHECK_SCRIPT]

    const listed = `  - ${CHECK_SCRIPT}\n  - ${MIGRATION}`

    expect(checkHumanReview({ files, labels: ["documentation"] })).toStrictEqual({
      message: `This pull request changes paths under human review:\n${listed}\nOnce a person has read the change, they add the ${HUMAN_REVIEW_LABEL} label, which runs this check again; an agent never adds it. See https://saasyland.com/docs/conventions/git-workflow#human-review`,
      passed: false,
    })
    expect(checkHumanReview({ files, labels: [HUMAN_REVIEW_LABEL] })).toStrictEqual({
      message: `A person approved these paths under human review with the ${HUMAN_REVIEW_LABEL} label:\n${listed}`,
      passed: true,
    })
  })
})
