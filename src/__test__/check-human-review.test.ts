import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { HUMAN_REVIEW_LABEL } from "~/src/data/human-review"

import { checkHumanReview, isHumanReviewPath } from "~/scripts/check-human-review"

const WORKFLOW = readFileSync(".github/workflows/human-review.yml", "utf8")
const MIGRATION = "src/integrations/drizzle-orm/migrations/0042_orders.sql"
const CHECK_SCRIPT = "scripts/check-content.ts"
const DOCS_PAGE = "content/docs/agents/index.en-US.mdx"

describe("isHumanReviewPath", () => {
  it("matches a file inside a listed folder, a listed file and a listed pattern", () => {
    expect(isHumanReviewPath(MIGRATION)).toBe(true)
    expect(isHumanReviewPath("wrangler.jsonc")).toBe(true)
    expect(isHumanReviewPath(".env.example")).toBe(true)
    expect(isHumanReviewPath("src/routes/api/cli.v1.activate.ts")).toBe(true)
    expect(isHumanReviewPath(CHECK_SCRIPT)).toBe(true)
    expect(isHumanReviewPath("scripts/radius-lint-plugin.ts")).toBe(true)
    expect(isHumanReviewPath(".claude/settings.json")).toBe(true)
  })

  it("leaves out files beside them", () => {
    expect(isHumanReviewPath(DOCS_PAGE)).toBe(false)
    expect(isHumanReviewPath("scripts/sync-skills.ts")).toBe(false)
    expect(isHumanReviewPath("src/integrations/polar-like/notes.ts")).toBe(false)
    expect(isHumanReviewPath("scripts/nested/check-content.ts")).toBe(false)
  })
})

describe("checkHumanReview", () => {
  it("passes a pull request that changes no path under human review", () => {
    expect(checkHumanReview({ files: [DOCS_PAGE], labels: [] })).toStrictEqual({
      message: "This pull request changes no path under human review.",
      passed: true,
    })
  })

  it("fails a change to a path under human review until a person adds the label, naming each path once", () => {
    const { message, passed } = checkHumanReview({ files: [MIGRATION, CHECK_SCRIPT, DOCS_PAGE, MIGRATION], labels: ["documentation"] })

    expect(passed).toBe(false)
    expect(message).toBe(
      `This pull request changes paths under human review:\n  - ${CHECK_SCRIPT}\n  - ${MIGRATION}\nA person reads the change and then adds the "${HUMAN_REVIEW_LABEL}" label, which reruns this check; an agent never adds it. See https://saasyland.com/docs/agents/hooks-and-permissions#human-review`,
    )
  })

  it("passes the same change once the label is on the pull request", () => {
    expect(checkHumanReview({ files: [MIGRATION], labels: [HUMAN_REVIEW_LABEL] })).toStrictEqual({
      message: `A person approved the change to these paths under human review with "${HUMAN_REVIEW_LABEL}":\n  - ${MIGRATION}`,
      passed: true,
    })
  })
})

describe("human-review.yml", () => {
  it("reruns when a label is added or removed, and skips merge groups, which the pull request's own run already checked", () => {
    expect(WORKFLOW).toContain("types: [opened, synchronize, reopened, ready_for_review, labeled, unlabeled]")
    expect(WORKFLOW).toContain("merge_group:")
    expect(WORKFLOW).toContain("if: github.event_name == 'pull_request'")
  })

  it("passes the labels to the script through the environment, never into the command line", () => {
    expect(WORKFLOW).toMatch(/LABELS: \$\{\{ toJSON\(github\.event\.pull_request\.labels\.\*\.name\) \}\}/u)
    expect(WORKFLOW).toContain('run: bun scripts/check-human-review.ts "$RUNNER_TEMP/changed-files.txt"')
  })
})
