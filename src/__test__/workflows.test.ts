import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { globSync, readFileSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"
import * as zod from "zod"

import { FEATURE_SCENARIO } from "~/src/platform/features/features"
import { importClosure, importSpecifiers } from "~/src/platform/testing/lib/import-closure"
import { UPDATES_REPORT_MODE } from "~/src/platform/toolchain/dependencies"
import { COMMIT, RELEASE_TAG, actionReferences, workflowPaths } from "~/src/platform/toolchain/github-actions"
import {
  PLAYWRIGHT_DISTRIBUTION,
  PLAYWRIGHT_IMAGE_OUTPUT,
  declaredPlaywrightImage,
  playwrightImage,
} from "~/src/platform/toolchain/playwright-image"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { CLI_TEST_LICENSE_KEY_SECRET } from "~/e2e/deployed/cli-journey"

const REMOTION_WORKFLOW = ".github/workflows/remotion.yml"
const DEPLOY_WORKFLOW = ".github/workflows/deploy-reusable.yml"
const E2E_WORKFLOW = ".github/workflows/e2e-reusable.yml"
const E2E_FULL_WORKFLOW = ".github/workflows/e2e-full.yml"
const CI_WORKFLOW = ".github/workflows/ci.yml"
const MAIN_WORKFLOW = ".github/workflows/deploy.yml"
const PREVIEW_WORKFLOW = ".github/workflows/preview.yml"
const JOURNEY_WORKFLOW = ".github/workflows/journey.yml"
const UPDATES_WORKFLOW = ".github/workflows/updates.yml"
const JOURNEY_SETTINGS_FILE = "e2e/deployed/settings.ts"
const SETUP_ACTION = ".github/actions/setup/action.yml"
const REMOTION = readFileSync(REMOTION_WORKFLOW, "utf8")
const DEPLOY = readFileSync(DEPLOY_WORKFLOW, "utf8")
const E2E = readFileSync(E2E_WORKFLOW, "utf8")
const E2E_FULL = readFileSync(E2E_FULL_WORKFLOW, "utf8")
const CI = readFileSync(CI_WORKFLOW, "utf8")
const MAIN = readFileSync(MAIN_WORKFLOW, "utf8")
const PREVIEW = readFileSync(PREVIEW_WORKFLOW, "utf8")
const JOURNEY = readFileSync(JOURNEY_WORKFLOW, "utf8")
const UPDATES = readFileSync(UPDATES_WORKFLOW, "utf8")
const JOURNEY_SETTINGS = readFileSync(JOURNEY_SETTINGS_FILE, "utf8")
const JOURNEY_SPEC = readFileSync("e2e/deployed/journey.spec.ts", "utf8")
const SETUP = readFileSync(SETUP_ACTION, "utf8")
const E2E_SHARDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const TEST_SHARDS = [1, 2, 3, 4]
const JOBS_SECTION = "\njobs:\n"
const TRIGGERS_SECTION = /^on:\n(?<triggers>(?: {2}.+\n| {4}.+\n)+)/mu
const QUEUED = ["cancel-in-progress: false", "queue: max"]
const WHOLE_COMMIT_HISTORY = ["fetch-depth: 0"]
const PARTIAL_CLONE = "filter:"
const REMOTION_PATHS = "remotion/**"
const REMOTION_SOURCES = "remotion/src/**/*.{ts,tsx}"

const expression = (body: string): string => `\${{ ${body} }}`

const contextExpression = ({ context, property }: { readonly context: string; readonly property: string }): string =>
  expression(`${context}.${property}`)

const BROWSER = expression("inputs.browser")
const TEST_WORKER_ARCHIVE = `test-worker-${BROWSER}.tar.zst`
const TEST_WORKER_ARTIFACT = `path: ${TEST_WORKER_ARCHIVE}\n          archive: false\n`
const BLOB_REPORT_ARTIFACT = `name: blob-report-${BROWSER}-${expression("matrix.shard")}`
const AGGREGATE_CHECK = `name: Build and E2E (${BROWSER})`
const SHARD_COMMAND = `bunx playwright test -c e2e --project=${BROWSER} --shard=${expression("matrix.shard")}/${expression("strategy.job-total")}`
const REQUIRED_CHECK = "name: Format, lint, types, i18n, tests"
const UNPACK_BUILD = `tar --zstd --extract --file ${TEST_WORKER_ARCHIVE}`
const AFTER_BUILD = "\n    needs: build\n"
const AFTER_IMAGE_AND_BUILD = "\n    needs: [image, build]\n"
const SETUP_STEP = "- uses: ./.github/actions/setup"
const NAME_IMAGE = `run: bun src/platform/ci/output-playwright-image.ts >> "$GITHUB_OUTPUT"`
const IMAGE_OUTPUT = `${PLAYWRIGHT_IMAGE_OUTPUT}: ${contextExpression({ context: "steps.image.outputs", property: PLAYWRIGHT_IMAGE_OUTPUT })}`
const IMAGE_CONTAINER = `container:\n      image: ${contextExpression({ context: "needs.image.outputs", property: PLAYWRIGHT_IMAGE_OUTPUT })}\n      options: --init --ipc=host --user 1001\n    defaults:\n      run:\n        shell: bash\n`
const BUN_FROM_NPM = `run: npm install --global --prefix "$HOME/.bun" "$(node --print 'require("./package.json").packageManager')"`
const INSTALLED_PLAYWRIGHT = "node_modules/@playwright/test/package.json"
const BROWSER_PROVISIONING = ["playwright install", "apt-get", "cloud-init", "ms-playwright", "sudo", "unzip -q"]
const VISUAL_COMMAND = "run: bun run test:visual"
const ACTIONS_READ = "actions: read"
const TEST_SHARD_COMMAND = `bun run test:coverage\n          --shard=${expression("matrix.shard")}/${expression("strategy.job-total")}\n          --reporter=default --reporter=blob`
const TEST_BLOB_ARTIFACT = `name: vitest-blob-${expression("matrix.shard")}`
const DEPENDENCY_SCAN = "run: bun run deps:audit"
const MERGE_COMMAND = "run: bun run test:coverage --merge-reports"
const UNLESS_CANCELLED = `if: ${expression("!cancelled()")}`
const UNLESS_UPLOAD = `if: ${expression("!inputs.upload")}`
const DEPLOYMENT_UNLESS_UPLOAD = `deployment: ${expression("!inputs.upload")}`
const UPLOAD_CONCURRENCY = `group: cloudflare-${expression("inputs.upload && format('upload-{0}', github.run_id) || format('deploy-{0}', inputs.target)")}`
const UPLOAD_SKIPPED_STEPS = 3
const UNTESTED = "if: needs.tested.outputs.tested != 'true'"
const TESTED_OR_CHECKED = "(needs.tested.outputs.tested == 'true' || needs.checks.result == 'success')"
const AFTER_PREVIEW = `if: ${expression("!cancelled() && needs.deploy-preview.result == 'success'")}`
const PULL_REQUEST_CANCELLATION = `cancel-in-progress: ${expression("github.event_name == 'pull_request'")}`

const ALL_JOURNEYS = "all"
const WEEKLY_SCHEDULE = /^ {4}- cron: "\d+ \d+ \* \* [0-6]"\n/mu
const UPDATES_FILE = '"$RUNNER_TEMP/updates.json"'
const ISSUE_PERMISSIONS = "\npermissions:\n  contents: read\n  issues: write\n\n"
const UPGRADE_JOURNEY = "upgrade"
const JOURNEY_FILTER = 'filter=(--grep "@$JOURNEY")'
const JOURNEY_SUMMARY = 'run: bun src/platform/ci/write-journey-summary.ts playwright-report/journey.json >> "$GITHUB_STEP_SUMMARY"'
const SETTINGS_SCHEMA = /const settingsSchema = zod\.object\(\{\n(?<keys>(?: {2}.+\n)+)\}\)/u
const SETTING_KEY = /^ {2}(?<name>[A-Z_]+):/gmu
const JOURNEY_TAG = /const journeyTag = \(journey: Journey\): string => `@\$\{journey\}`/u
const DISPATCH_OPTIONS = /options:\n(?<options>(?: {10}- .+\n)+)/u
const TRIGGER_PATHS = /paths:\n(?<entries>(?: +- "[^"]+"\n)+)/gu
const TRIGGER_PATH = /"(?<path>[^"]+)"/gu
const CHECKOUT_OPTIONS = /uses: actions\/checkout@[\da-f]{40} # v[\d.]+\n +with:\n(?<options>(?: {10}[\w-]+: .+\n)+)/gu
const CHOOSE_RELEASE_TAG =
  /- name: Choose the release tag\n +id: release-tag\n +if: inputs\.target == 'production'\n +run: bun src\/platform\/ci\/choose-release-tag\.ts "\$GITHUB_SHA" >> "\$GITHUB_OUTPUT"\n/u
const BUILD_WITH_RELEASE_TAG =
  /- name: Build Worker and verify artifacts\n +if: \$\{\{ !inputs\.already-uploaded && steps\.credentials\.outputs\.configured == 'true' \}\}\n +env:\n +RELEASE_TAG: \$\{\{ steps\.release-tag\.outputs\.tag \}\}\n/u
const DEPLOY_JOB_RELEASE_TAG = /\n {4}outputs:\n {6}release-tag: \$\{\{ steps\.release-tag\.outputs\.tag \}\}\n/u
const WORKFLOW_RELEASE_TAG =
  /\n {4}outputs:\n {6}release-tag:\n {8}description: .+\n {8}value: \$\{\{ jobs\.deploy\.outputs\.release-tag \}\}\n/u
const PUBLISH_RELEASE_TAG =
  /RELEASE_TAG: \$\{\{ needs\.deploy-production\.outputs\.release-tag \}\}\n +run: bun src\/platform\/ci\/publish-release\.ts "\$GITHUB_SHA" "\$RELEASE_TAG"\n/u
const JOB_HEADER = /^ {2}(?<id>[\w-]+):\n/gmu
const CLI_JOURNEY_STEP = "Check the paid CLI journey"
const CLI_JOURNEY_COMMAND = 'bun src/platform/ci/verify-cli-journey.ts "$DEPLOY_TARGET"'
const MISSING_KEY_WARNING = `if [[ -z "$${CLI_VARIABLE.LICENSE_KEY}" ]]; then\n  echo "::warning::`
const LIVE_SITE_STEP = "Check the live site"
const deployStepSchema = zod.object({
  env: zod.record(zod.string(), zod.string()).optional(),
  if: zod.string().optional(),
  name: zod.string(),
  run: zod.string().optional(),
})
const deployStepsSchema = zod.object({ steps: zod.array(deployStepSchema) })
const deployJobSchema = zod.object({ jobs: zod.object({ deploy: deployStepsSchema }) })
const WORKFLOW_CONCURRENCY = /^concurrency:\n(?<settings>(?: {2}.+\n)+)/mu
const SHARD_MATRIX = /matrix:\n +shard: \[(?<shards>[\d, ]+)\]\n/u
const SCENARIO_MATRIX = /matrix:\n +scenario: \[(?<scenarios>[\w, -]+)\]\n/u
const DOWNLOAD_ACTION = /uses: actions\/download-artifact@[\da-f]{40} # v[\d.]+\n/u
const ENVIRONMENT_URL = /url: \$\{\{ inputs\.target == '(?<target>[^']+)' && '(?<targetUrl>[^']+)' \|\| '(?<fallbackUrl>[^']+)' \}\}/u

const entriesSchema = zod.object({ entries: zod.string() })
const pathSchema = zod.object({ path: zod.string() })
const triggerListsSchema = zod.tuple([zod.array(zod.string()), zod.array(zod.string())])
const checkoutOptionsSchema = zod.object({ options: zod.string() })
const environmentUrlSchema = zod.object({ fallbackUrl: zod.string(), target: zod.string(), targetUrl: zod.string() })
const jobHeaderSchema = zod.object({ id: zod.string() })
const concurrencySchema = zod.object({ settings: zod.string() })
const shardMatrixSchema = zod.object({ shards: zod.string() })
const scenarioMatrixSchema = zod.object({ scenarios: zod.string() })
const triggersSchema = zod.object({ triggers: zod.string() })
const settingKeysSchema = zod.object({ keys: zod.string() })
const settingNameSchema = zod.object({ name: zod.string() })
const dispatchOptionsSchema = zod.object({ options: zod.string() })

const JOURNEY_SETTING_NAMES = [...settingKeysSchema.parse(SETTINGS_SCHEMA.exec(JOURNEY_SETTINGS)?.groups).keys.matchAll(SETTING_KEY)].map(
  (key) => settingNameSchema.parse(key.groups).name,
)
const JOURNEY_SECRET_NAMES = JOURNEY_SETTING_NAMES.filter((name) => name !== "POLAR_SERVER")

const dispatchOptionsOf = (workflow: string): string[] =>
  dispatchOptionsSchema
    .parse(DISPATCH_OPTIONS.exec(workflow)?.groups)
    .options.trim()
    .split("\n")
    .map((option) => option.replace("- ", "").trim())

const listedPaths = (entries: string): string[] => [...entries.matchAll(TRIGGER_PATH)].map((entry) => pathSchema.parse(entry.groups).path)

const triggerPaths = (workflow: string) =>
  triggerListsSchema.parse([...workflow.matchAll(TRIGGER_PATHS)].map((list) => listedPaths(entriesSchema.parse(list.groups).entries)))

const [PULL_REQUEST_PATHS, PUSH_PATHS] = triggerPaths(REMOTION)
const WORKFLOW_OWN_PATHS = [REMOTION_PATHS, REMOTION_WORKFLOW]
const WEBSITE_PATHS = PULL_REQUEST_PATHS.filter((glob) => !WORKFLOW_OWN_PATHS.includes(glob))
const IMPORTED_WEBSITE_FILES = importClosure(globSync(REMOTION_SOURCES)).filter((file) => !posix.matchesGlob(file, REMOTION_PATHS))

const optionsOf = (checkout: RegExpExecArray): string[] =>
  checkoutOptionsSchema
    .parse(checkout.groups)
    .options.trim()
    .split("\n")
    .map((option) => option.trim())

const checkoutsOf = (workflow: string): string[][] => [...workflow.matchAll(CHECKOUT_OPTIONS)].map((checkout) => optionsOf(checkout))

const jobsOf = (workflow: string): ReadonlyMap<string, string> => {
  const jobs = workflow.slice(workflow.indexOf(JOBS_SECTION))
  const headers = [...jobs.matchAll(JOB_HEADER)]

  return new Map(
    headers.map((header, index) => [jobHeaderSchema.parse(header.groups).id, jobs.slice(header.index, headers[index + 1]?.index)]),
  )
}

const jobOf = ({ id, workflow }: { readonly id: string; readonly workflow: string }): string => zod.string().parse(jobsOf(workflow).get(id))

const concurrencyOf = (workflow: string): string[] =>
  concurrencySchema
    .parse(WORKFLOW_CONCURRENCY.exec(workflow)?.groups)
    .settings.trim()
    .split("\n")
    .map((setting) => setting.trim())

const triggersOf = (workflow: string): string[] =>
  triggersSchema
    .parse(TRIGGERS_SECTION.exec(workflow)?.groups)
    .triggers.split("\n")
    .filter((line) => line.startsWith("  ") && !line.startsWith("    "))
    .map((line) => line.trim())

const shardsOf = (workflow: string): number[] => shardMatrixSchema.parse(SHARD_MATRIX.exec(workflow)?.groups).shards.split(",").map(Number)

const scenariosOf = (job: string): string[] =>
  scenarioMatrixSchema
    .parse(SCENARIO_MATRIX.exec(job)?.groups)
    .scenarios.split(",")
    .map((scenario) => scenario.trim())

const [DOWNLOAD_STEP] = DOWNLOAD_ACTION.exec(jobOf({ id: "report", workflow: E2E })) ?? []
const DOWNLOAD_BUILD = `${zod.string().parse(DOWNLOAD_STEP)}        with:\n          name: ${TEST_WORKER_ARCHIVE}\n`

const isWatched = (file: string): boolean => WEBSITE_PATHS.some((glob) => posix.matchesGlob(file, glob))
const isImported = (glob: string): boolean => IMPORTED_WEBSITE_FILES.some((file) => posix.matchesGlob(file, glob))

describe(REMOTION_WORKFLOW, () => {
  it("runs on the same paths for pull requests and pushes to main", () => {
    expect(PUSH_PATHS).toStrictEqual(PULL_REQUEST_PATHS)
  })

  it("runs when remotion/ or the workflow itself changes", () => {
    expect(PULL_REQUEST_PATHS).toStrictEqual(expect.arrayContaining(WORKFLOW_OWN_PATHS))
  })

  it("runs when a website file that remotion/src imports changes, directly or through other website files", () => {
    expect(IMPORTED_WEBSITE_FILES.filter((file) => !isWatched(file))).toStrictEqual([])
  })

  it("watches no website path that remotion/src does not import", () => {
    expect(WEBSITE_PATHS.filter((glob) => !isImported(glob))).toStrictEqual([])
  })
})

describe(DEPLOY_WORKFLOW, () => {
  it("links each GitHub environment to its host in DEPLOYED_HOSTS", () => {
    const urls = environmentUrlSchema.parse(ENVIRONMENT_URL.exec(DEPLOY)?.groups)

    expect(urls).toStrictEqual({
      fallbackUrl: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`,
      target: ENVIRONMENT.PRODUCTION,
      targetUrl: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]}`,
    })
  })
})

describe("checkouts that read the changelog", () => {
  it.each([
    { checkouts: checkoutsOf(jobOf({ id: "build", workflow: E2E })), job: `the build in ${E2E_WORKFLOW}` },
    {
      checkouts: checkoutsOf(jobOf({ id: "shard", workflow: E2E })),
      job: `the shards in ${E2E_WORKFLOW}, whose content spec reads the changelog`,
    },
    { checkouts: checkoutsOf(DEPLOY), job: `the build in ${DEPLOY_WORKFLOW}` },
    { checkouts: checkoutsOf(jobOf({ id: "release", workflow: MAIN })), job: `the release job in ${MAIN_WORKFLOW}` },
  ])("clone the whole history in one request for $job, which dates the changelog entries", ({ checkouts }) => {
    expect(checkouts).toHaveLength(1)
    expect(checkouts.flat()).toStrictEqual(expect.arrayContaining(WHOLE_COMMIT_HISTORY))
    expect(checkouts.flat().join("\n")).not.toContain(PARTIAL_CLONE)
  })
})

describe(E2E_WORKFLOW, () => {
  it("builds the test Worker once and hands the build and its seeded state to the shards", () => {
    const build = jobOf({ id: "build", workflow: E2E })
    const shard = jobOf({ id: "shard", workflow: E2E })

    expect(build).toContain("run: bun run db:reset:test")
    expect(build).toContain("run: bun run build:test")
    expect(build).toContain("git tag --list | LC_ALL=C sort > test-worker.tags")
    expect(build).toContain(`tar --zstd --create --file ${TEST_WORKER_ARCHIVE} .cloudflare/output .cloudflare/test-state test-worker.tags`)
    expect(build).toContain(TEST_WORKER_ARTIFACT)
    expect(shard).toContain(DOWNLOAD_BUILD)
    expect(shard).not.toContain("build:test")
  })

  it.each([
    { job: "shard", needs: AFTER_IMAGE_AND_BUILD },
    { job: "visual", needs: AFTER_BUILD },
  ])(
    "starts the $job job only after the build, so it never holds a runner while it waits, and downloads the build with the report's pinned action",
    ({ job, needs }) => {
      expect(jobOf({ id: job, workflow: E2E })).toContain(needs)
      expect(jobOf({ id: job, workflow: E2E })).toContain(DOWNLOAD_BUILD)
      expect(jobOf({ id: job, workflow: E2E }).indexOf(SETUP_STEP)).toBeLessThan(jobOf({ id: job, workflow: E2E }).indexOf(DOWNLOAD_BUILD))
      expect(jobOf({ id: job, workflow: E2E }).indexOf(DOWNLOAD_BUILD)).toBeLessThan(
        jobOf({ id: job, workflow: E2E }).indexOf(UNPACK_BUILD),
      )
      expect(jobOf({ id: job, workflow: E2E })).toContain(`rm ${TEST_WORKER_ARCHIVE} test-worker.tags`)
    },
  )

  it("asks for actions: read in no job, because the shards download the build of their own run", () => {
    expect([CI, E2E_FULL, MAIN, E2E].join("\n")).not.toContain(ACTIONS_READ)
  })

  it("gives the shards the release tags the build read, so a release tagged in between cannot change the changelog they expect", () => {
    expect(jobOf({ id: "shard", workflow: E2E })).toContain(
      "git tag --list | LC_ALL=C sort | comm -13 test-worker.tags - | xargs --no-run-if-empty git tag --delete",
    )
  })

  it("splits the browser suite across ten shards that each run their part", () => {
    expect(shardsOf(E2E)).toStrictEqual(E2E_SHARDS)
    expect(jobOf({ id: "shard", workflow: E2E })).toContain(`run: ${SHARD_COMMAND}`)
    expect(jobOf({ id: "shard", workflow: E2E })).toContain("fail-fast: false")
  })

  it("reports one check per browser that needs the build, every shard and the visual tests and fails unless each passed or was skipped for WebKit", () => {
    const report = jobOf({ id: "report", workflow: E2E })

    expect(report).toContain(AGGREGATE_CHECK)
    expect(report).toContain("needs: [build, shard, visual]")
    expect(report).toContain(UNLESS_CANCELLED)
    expect(report).toContain(
      'if [[ "$BUILD_RESULT" != "success" || "$SHARD_RESULT" != "success" || ("$VISUAL_RESULT" != "success" && "$VISUAL_RESULT" != "skipped") ]]; then',
    )
  })

  it("runs the visual tests in Chromium only, on the shards' build, and uploads the differences when they fail", () => {
    const visual = jobOf({ id: "visual", workflow: E2E })

    expect(visual).toContain("if: inputs.browser == 'chromium'")
    expect(visual).toContain(DOWNLOAD_BUILD)
    expect(visual).not.toContain("build:test")
    expect(visual.indexOf(UNPACK_BUILD)).toBeLessThan(visual.indexOf(VISUAL_COMMAND))
    expect(visual).toContain("name: visual-differences")
  })

  it("merges the shards' blob reports into one HTML report when a shard fails", () => {
    expect(jobOf({ id: "shard", workflow: E2E })).toContain(BLOB_REPORT_ARTIFACT)
    expect(jobOf({ id: "report", workflow: E2E })).toContain("run: bun run test:e2e:merge-reports all-blob-reports")
  })
})

describe("the jobs that drive a browser", () => {
  it.each([
    { job: jobOf({ id: "shard", workflow: E2E }), name: `the shards in ${E2E_WORKFLOW}`, needs: AFTER_IMAGE_AND_BUILD, workflow: E2E },
    {
      job: jobOf({ id: "journey", workflow: JOURNEY }),
      name: `the journey in ${JOURNEY_WORKFLOW}`,
      needs: "\n    needs: image\n",
      workflow: JOURNEY,
    },
  ])("run $name in the Playwright image of the version in package.json, which a job beside them names", ({ job, needs, workflow }) => {
    const image = jobOf({ id: "image", workflow })

    expect(image).toContain(NAME_IMAGE)
    expect(image).toContain(IMAGE_OUTPUT)
    expect(image).toContain(
      "sparse-checkout: |\n            package.json\n            src/platform/ci/output-playwright-image.ts\n            src/platform/toolchain/playwright-image.ts\n            tsconfig.json\n",
    )
    expect(job).toContain(needs)
    expect(job).toContain(IMAGE_CONTAINER)
  })

  it.each([
    { job: jobOf({ id: "shard", workflow: E2E }), name: `the shards in ${E2E_WORKFLOW}` },
    { job: jobOf({ id: "journey", workflow: JOURNEY }), name: `the journey in ${JOURNEY_WORKFLOW}` },
  ])("install no browser and no system package in $name, and Bun from npm before the setup action", ({ job }) => {
    expect(BROWSER_PROVISIONING.filter((command) => job.includes(command))).toStrictEqual([])
    expect(job.indexOf(BUN_FROM_NPM)).toBeGreaterThan(0)
    expect(job.indexOf(BUN_FROM_NPM)).toBeLessThan(job.indexOf(SETUP_STEP))
  })

  it("use the image of the installed @playwright/test, which package.json pins", () => {
    const { version } = zod.object({ version: zod.string() }).parse(JSON.parse(readFileSync(INSTALLED_PLAYWRIGHT, "utf8")))

    expect(declaredPlaywrightImage()).toBe(playwrightImage({ distribution: PLAYWRIGHT_DISTRIBUTION.E2E, version }))
  })
})

describe("workflow concurrency", () => {
  it(`cancels a superseded pull request run in ${CI_WORKFLOW} and nothing else`, () => {
    expect(concurrencyOf(CI)).toContain(PULL_REQUEST_CANCELLATION)
    expect(concurrencyOf(CI)).not.toContain("queue: max")
  })

  it.each([
    { path: MAIN_WORKFLOW, workflow: MAIN },
    { path: E2E_FULL_WORKFLOW, workflow: E2E_FULL },
  ])("runs one push of $path on main at a time, finishes a started run and lets a newer push replace one still waiting", ({ workflow }) => {
    expect(concurrencyOf(workflow)).toContain("cancel-in-progress: false")
    expect(concurrencyOf(workflow)).not.toContain("queue: max")
  })

  it(`never cancels a run of ${PREVIEW_WORKFLOW}`, () => {
    expect(concurrencyOf(PREVIEW)).toContain("cancel-in-progress: false")
  })
})

describe(CI_WORKFLOW, () => {
  it("runs on pull requests and on the merge queue's groups, which must report every required check", () => {
    expect(triggersOf(CI)).toStrictEqual(["pull_request:", "merge_group:", "workflow_call:"])
  })

  it("runs the format, lint, type and i18n checks in a job of their own, beside the test shards", () => {
    expect(jobOf({ id: "check", workflow: CI })).toContain("run: bun run check")
    expect(jobOf({ id: "check", workflow: CI })).toContain("needs: tested\n")
  })

  it("fails the required check on a high or critical advisory in a production dependency, after the other checks", () => {
    const check = jobOf({ id: "check", workflow: CI })

    expect(check.indexOf(DEPENDENCY_SCAN)).toBeGreaterThan(check.indexOf("run: bun run check"))
  })

  it("writes the CycloneDX SBOM of the production dependencies in every run and uploads it", () => {
    const sbom = jobOf({ id: "sbom", workflow: CI })

    expect(sbom).toContain("run: bun run deps:sbom")
    expect(sbom).toContain("name: sbom\n          path: sbom.cdx.json\n")
    expect(sbom).toContain("if-no-files-found: error")
    expect(sbom.split(" if: ")).toHaveLength(2)
  })

  it("splits the tests with coverage across four shards that each upload a blob report", () => {
    const test = jobOf({ id: "test", workflow: CI })

    expect(shardsOf(test)).toStrictEqual(TEST_SHARDS)
    expect(test).toContain("fail-fast: false")
    expect(test).toContain(TEST_SHARD_COMMAND)
    expect(test).toContain(TEST_BLOB_ARTIFACT)
    expect(test).toContain("if-no-files-found: error")
  })

  it("reports the required check from one job that merges the shards' coverage under the configured thresholds and fails unless the checks, every shard, every scenario without features and SonarQube Cloud passed", () => {
    const verify = jobOf({ id: "verify", workflow: CI })

    expect(verify).toContain(REQUIRED_CHECK)
    expect(verify).toContain("needs: [tested, check, test, features, sonarqube]")
    expect(verify).toContain(UNLESS_CANCELLED)
    expect(verify).toContain(MERGE_COMMAND)
    expect(verify).not.toContain("--coverage.thresholds")
    expect(verify).toContain(
      'if [[ "$CHECK_RESULT" != "success" || "$TEST_RESULT" != "success" || "$FEATURES_RESULT" != "success" || "$SONARQUBE_RESULT" != "success" ]]; then',
    )
  })

  it("fails a pull request that has a finding in SonarQube Cloud, and passes only the commits that SonarQube Cloud does not read", () => {
    const sonarqube = jobOf({ id: "sonarqube", workflow: CI })

    expect(sonarqube).toContain(
      `if: github.event_name == 'pull_request'\n        env:\n          PULL_REQUEST: \${{ github.event.pull_request.number }}`,
    )
    expect(sonarqube).toContain('run: bun run check:sonarqube "$PULL_REQUEST"')
    expect(sonarqube).not.toContain("continue-on-error")
  })

  it("runs the browser suite in Chromium and in WebKit on every pull request, one required check per browser", () => {
    expect(jobOf({ id: "e2e", workflow: CI })).toContain("browser: chromium")
    expect(jobOf({ id: "e2e-webkit", workflow: CI })).toContain("browser: webkit")
    expect(jobOf({ id: "e2e-webkit", workflow: CI })).toContain(`uses: ./${E2E_WORKFLOW}`)
  })

  it("fails the run when the site does not check without the features of a scenario in src/platform/features/features.ts, one job per scenario", () => {
    const features = jobOf({ id: "features", workflow: CI })

    expect(scenariosOf(features)).toStrictEqual(Object.values(FEATURE_SCENARIO))
    expect(features).toContain("fail-fast: false")
    expect(features).toContain(`run: bun run check:features ${expression("matrix.scenario")}`)
    expect(features).not.toContain("continue-on-error")
  })

  it("uploads the preview Worker as a version, deploying nothing, for every merge group and every pull request that can read the secrets", () => {
    const upload = jobOf({ id: "upload", workflow: CI })

    expect(upload).toContain(`uses: ./${DEPLOY_WORKFLOW}`)
    expect(upload).toContain("target: preview")
    expect(upload).toContain("upload: true")
    expect(upload).toContain("github.event_name == 'merge_group' ||")
    expect(upload).toContain("github.event.pull_request.head.repo.full_name == github.repository")
    expect(upload).toContain("permissions:\n      contents: read\n      deployments: read\n      pull-requests: write\n")
  })
})

describe(DEPLOY_WORKFLOW, () => {
  it("uploads a version in place of the migrations and the deploy when asked to, and then records no GitHub deployment", () => {
    expect(DEPLOY).toContain(DEPLOYMENT_UNLESS_UPLOAD)
    expect(DEPLOY.split(UNLESS_UPLOAD)).toHaveLength(UPLOAD_SKIPPED_STEPS + 1)
    expect(DEPLOY).toContain("if: inputs.upload")
    expect(DEPLOY).toContain('vp exec cf workers versions create --prebuilt --message "$GITHUB_EVENT_NAME $GITHUB_SHA"')
  })

  it("deploys the Build Output it checked, never creates a resource and never writes a secret", () => {
    expect(DEPLOY).toContain('vp exec cf deploy --prebuilt --no-provision --message "$GITHUB_EVENT_NAME $GITHUB_SHA"')
    expect(DEPLOY).not.toContain("--secrets-file")
  })

  it("runs the uploads of different runs side by side and queues the deploys of one target", () => {
    expect(DEPLOY).toContain(UPLOAD_CONCURRENCY)
  })

  it("checks the paid CLI journey after a production deploy and its live site check, with the Production environment's test licence key, and only warns while that key is missing", () => {
    const { steps } = deployJobSchema.parse(parse(DEPLOY)).jobs.deploy
    const names = steps.map(({ name }) => name)
    const journey = steps.find(({ name }) => name === CLI_JOURNEY_STEP)

    expect(names.indexOf(CLI_JOURNEY_STEP)).toBeGreaterThan(names.indexOf(LIVE_SITE_STEP))
    expect(journey).toMatchObject({
      env: { [CLI_VARIABLE.LICENSE_KEY]: expression(`secrets.${CLI_TEST_LICENSE_KEY_SECRET}`) },
      if: "inputs.target == 'production' && !inputs.upload",
    })
    expect(journey?.run).toContain(CLI_JOURNEY_COMMAND)
    expect(journey?.run).toContain(MISSING_KEY_WARNING)
    expect(journey?.run).toContain(CLI_TEST_LICENSE_KEY_SECRET)
  })

  it("writes the preview into a pull request's description after each upload, with one of the two steps that hold the token", () => {
    expect(DEPLOY).toContain("if: inputs.upload && github.event.pull_request.number")
    expect(DEPLOY).toContain(`GH_TOKEN: ${expression("github.token")}`)
    expect(DEPLOY.split("github.token")).toHaveLength(3)
    expect(DEPLOY).toContain('run: bun src/platform/ci/link-pr-preview.ts "$PULL_REQUEST"')
  })
})

describe(MAIN_WORKFLOW, () => {
  it(`runs the checks of ${CI_WORKFLOW} only for a commit that did not pass them before the merge`, () => {
    expect(jobOf({ id: "tested", workflow: MAIN })).toContain(
      'run: bun src/platform/ci/output-commit-tested.ts "$GITHUB_SHA" >> "$GITHUB_OUTPUT"',
    )
    expect(jobOf({ id: "checks", workflow: MAIN })).toContain("needs: tested")
    expect(jobOf({ id: "checks", workflow: MAIN })).toContain(UNTESTED)
    expect(jobOf({ id: "checks", workflow: MAIN })).toContain(`uses: ./${CI_WORKFLOW}`)
  })

  it("deploys the shared preview after the checks, and production only after the preview deploy succeeded", () => {
    expect(jobOf({ id: "deploy-preview", workflow: MAIN })).toContain(TESTED_OR_CHECKED)
    expect(jobOf({ id: "deploy-preview", workflow: MAIN })).toContain("target: preview")
    expect(jobOf({ id: "deploy-production", workflow: MAIN })).toContain("needs: [tested, checks, deploy-preview]")
    expect(jobOf({ id: "deploy-production", workflow: MAIN })).toContain(AFTER_PREVIEW)
  })
})

describe(PREVIEW_WORKFLOW, () => {
  it("deploys a branch to the shared preview only by hand, and only after its commit passed the checks main requires", () => {
    expect(triggersOf(PREVIEW)).toStrictEqual(["workflow_dispatch:"])
    expect(jobOf({ id: "tested", workflow: PREVIEW })).toContain(
      'run: bun src/platform/ci/output-commit-tested.ts "$GITHUB_SHA" | grep --quiet --line-regexp "tested=true"',
    )
    expect(jobOf({ id: "deploy-preview", workflow: PREVIEW })).toContain("needs: tested")
    expect(jobOf({ id: "deploy-preview", workflow: PREVIEW })).toContain("target: preview")
  })
})

describe(JOURNEY_WORKFLOW, () => {
  it("runs the journey suite every night and by hand, and never cancels a run whose orders it still has to refund", () => {
    expect(triggersOf(JOURNEY)).toStrictEqual(["schedule:", "workflow_dispatch:"])
    expect(concurrencyOf(JOURNEY)).toStrictEqual(expect.arrayContaining(QUEUED))
  })

  it("lets a manual run pick all journeys, one tier or the upgrade, which the suite tags its tests with", () => {
    expect(dispatchOptionsOf(JOURNEY)).toStrictEqual([ALL_JOURNEYS, ...LICENSE_TIERS, UPGRADE_JOURNEY])
    expect(JOURNEY).toContain(JOURNEY_FILTER)
    expect(JOURNEY_SPEC).toMatch(JOURNEY_TAG)
    expect(JOURNEY_SPEC).toContain(`journey: "${UPGRADE_JOURNEY}"`)
  })

  it("reads the Preview environment's secrets without recording a deployment, and gives the suite every setting it parses", () => {
    const job = jobOf({ id: "journey", workflow: JOURNEY })

    expect(job).toContain("environment:\n      name: Preview\n      deployment: false\n")
    expect(JOURNEY_SECRET_NAMES).toHaveLength(JOURNEY_SETTING_NAMES.length - 1)

    for (const name of JOURNEY_SECRET_NAMES) {
      expect(job).toContain(`${name}: ${contextExpression({ context: "secrets", property: name })}`)
    }
  })

  it("pays only in the Polar sandbox", () => {
    expect(jobOf({ id: "journey", workflow: JOURNEY })).toContain(`POLAR_SERVER: ${POLAR_SERVER.SANDBOX}\n`)
    expect(JOURNEY_SETTINGS).toContain("POLAR_SERVER: zod.literal(POLAR_SERVER.SANDBOX)")
    expect(JOURNEY.split("secrets.")).toHaveLength(JOURNEY_SECRET_NAMES.length + 1)
  })

  it("summarises the run in the job summary and uploads the report unless the run was cancelled", () => {
    const job = jobOf({ id: "journey", workflow: JOURNEY })

    expect(job).toContain(JOURNEY_SUMMARY)
    expect(job).toContain("name: journey-report")
    expect(job.split(UNLESS_CANCELLED)).toHaveLength(3)
    expect(job).not.toContain(ACTIONS_READ)
  })
})

describe(SETUP_ACTION, () => {
  it("restores the dependency cache and the toolchain once, through setup-vp", () => {
    expect(SETUP).toContain("cache: true")
    expect(SETUP).toContain("cache-toolchain: true")
    expect(SETUP).not.toContain("actions/cache")
  })
})

describe("the release tag of a production deploy", () => {
  it("is chosen before the build, which shows it on the changelog's entries of that deploy", () => {
    const chosen = DEPLOY.search(CHOOSE_RELEASE_TAG)
    const built = DEPLOY.search(BUILD_WITH_RELEASE_TAG)

    expect(chosen).toBeGreaterThan(0)
    expect(built).toBeGreaterThan(chosen)
  })

  it("leaves the deploy as an output of the reusable workflow and becomes the tag the release job publishes", () => {
    expect(DEPLOY).toMatch(DEPLOY_JOB_RELEASE_TAG)
    expect(DEPLOY).toMatch(WORKFLOW_RELEASE_TAG)
    expect(jobOf({ id: "release", workflow: MAIN })).toMatch(PUBLISH_RELEASE_TAG)
  })
})

describe(UPDATES_WORKFLOW, () => {
  it("looks for updates once a week and by hand, and never cancels a run that is writing the issue", () => {
    expect(triggersOf(UPDATES)).toStrictEqual(["schedule:", "workflow_dispatch:"])
    expect(UPDATES).toMatch(WEEKLY_SCHEDULE)
    expect(concurrencyOf(UPDATES)).toContain("cancel-in-progress: false")
  })

  it("may only read the repository and write issues", () => {
    expect(UPDATES).toContain(ISSUE_PERMISSIONS)
    expect(UPDATES.split("permissions:")).toHaveLength(2)
  })

  it("finds the updates in a step without a token and hands the token only to the step that writes the issue", () => {
    const job = jobOf({ id: "report", workflow: UPDATES })
    const find = job.indexOf(`run: bun src/platform/ci/report-updates.ts ${UPDATES_REPORT_MODE.FIND} ${UPDATES_FILE}`)
    const issue = job.indexOf(`run: bun src/platform/ci/report-updates.ts ${UPDATES_REPORT_MODE.ISSUE} ${UPDATES_FILE}`)

    expect(find).toBeGreaterThan(0)
    expect(issue).toBeGreaterThan(find)
    expect(job.split("github.token")).toHaveLength(2)
    expect(job.indexOf("GH_TOKEN")).toBeGreaterThan(issue)
    expect(job).toContain("persist-credentials: false")
  })

  it("scans the production dependencies every week once the issue is written, so a new advisory fails a run even when no pull request is open", () => {
    const job = jobOf({ id: "report", workflow: UPDATES })

    expect(job.indexOf(DEPENDENCY_SCAN)).toBeGreaterThan(job.indexOf("GH_TOKEN"))
  })
})

const ACTIONS = actionReferences(".")
const LOCAL_ACTION = /^\s*(?:-\s+)?uses:\s+\.\//u
const ANY_ACTION = /^\s*(?:-\s+)?uses:\s+/u

const linesOf = (pattern: RegExp): string[] =>
  workflowPaths(".").flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .filter((line) => pattern.test(line)),
  )

describe("the actions the workflows use", () => {
  it("are read from every workflow and composite action", () => {
    expect(workflowPaths(".")).toStrictEqual(expect.arrayContaining([CI_WORKFLOW, UPDATES_WORKFLOW, SETUP_ACTION]))
    expect(ACTIONS.length).toBeGreaterThan(0)
  })

  it("are each a local action or another repository's action at a full commit SHA", () => {
    expect(ACTIONS).toHaveLength(linesOf(ANY_ACTION).length - linesOf(LOCAL_ACTION).length)
    expect(ACTIONS.filter(({ ref }) => !COMMIT.test(ref))).toStrictEqual([])
  })

  it("name the release tag of their commit after it", () => {
    expect(ACTIONS.filter(({ tag = "" }) => !RELEASE_TAG.test(tag))).toStrictEqual([])
  })

  it("pin one release of each repository across every workflow", () => {
    const releases = new Set(ACTIONS.map(({ ref, repository, tag = "" }) => `${repository}@${ref} # ${tag}`))

    expect(releases.size).toBe(new Set(ACTIONS.map(({ repository }) => repository)).size)
  })
})

const PERMISSION_LEVELS = ["none", "read", "write"] as const

const permissionsSchema = zod.record(zod.string(), zod.enum(PERMISSION_LEVELS))
const workflowJobSchema = zod.looseObject({ permissions: permissionsSchema.optional(), uses: zod.string().optional() })
const workflowJobsSchema = zod.object({
  jobs: zod.record(zod.string(), workflowJobSchema),
  permissions: permissionsSchema.optional(),
})
const reusableWorkflowSchema = zod.object({ file: zod.string() })

type Permissions = zod.infer<typeof permissionsSchema>

const REUSABLE_WORKFLOW = /^\.\/(?<file>\.github\/workflows\/[\w-]+\.ya?ml)$/u

const workflowJobsOf = (file: string): zod.infer<typeof workflowJobsSchema> => workflowJobsSchema.parse(parse(readFileSync(file, "utf8")))

const requestedPermissions = (file: string): [string, Permissions[string]][] => {
  const { jobs, permissions: shared = {} } = workflowJobsOf(file)

  return Object.values(jobs).flatMap(({ permissions = shared }) => Object.entries(permissions))
}

const missingPermissions = ({
  granted,
  requested,
}: {
  readonly granted: Permissions
  readonly requested: readonly [string, Permissions[string]][]
}): string[] =>
  requested
    .filter(([scope, level]) => PERMISSION_LEVELS.indexOf(granted[scope] ?? "none") < PERMISSION_LEVELS.indexOf(level))
    .map(([scope, level]) => `${scope}: ${level}`)

const reusableCallsOf = (file: string): { readonly call: string; readonly missing: string[] }[] => {
  const { jobs, permissions: shared = {} } = workflowJobsOf(file)

  return Object.entries(jobs).flatMap(([id, { permissions = shared, uses = "" }]) => {
    const reusable = reusableWorkflowSchema.safeParse(REUSABLE_WORKFLOW.exec(uses)?.groups)
    if (reusable.success) {
      const callee = reusable.data.file

      return [
        {
          call: `${file} ${id} -> ${callee}`,
          missing: missingPermissions({ granted: permissions, requested: requestedPermissions(callee) }),
        },
      ]
    }

    return []
  })
}

describe("the reusable workflows", () => {
  it("are called only by jobs that grant every permission their jobs ask for, or GitHub refuses to start the run", () => {
    const calls = workflowPaths(".")
      .filter((file) => file.startsWith(".github/workflows/"))
      .flatMap((file) => reusableCallsOf(file))

    expect(calls.map(({ call }) => call)).toContain(`${MAIN_WORKFLOW} checks -> ${CI_WORKFLOW}`)
    expect(calls.filter(({ missing }) => missing.length > 0)).toStrictEqual([])
  })
})

const SPARSE_CHECKOUT = "sparse-checkout"
const TSCONFIG = "tsconfig.json"
const ROOT_IMPORT = "~/"
const BUN_SCRIPT = /\bbun (?<script>[\w./-]+\.ts)\b/gu

const stepSchema = zod.looseObject({ run: zod.string().optional(), with: zod.record(zod.string(), zod.unknown()).optional() })
const stepsSchema = zod.looseObject({ steps: zod.array(stepSchema).default([]) })
const scriptSchema = zod.object({ script: zod.string() })

type Step = zod.infer<typeof stepSchema>

const sparseCheckoutOf = (steps: readonly Step[]): string[] =>
  steps.flatMap((step) => {
    const listed = zod.string().safeParse(step.with?.[SPARSE_CHECKOUT])
    if (listed.success) {
      return listed.data
        .split("\n")
        .map((path) => path.trim())
        .filter((path) => path.length > 0)
    }

    return []
  })

const scriptsRunBy = (steps: readonly Step[]): string[] =>
  steps.flatMap(({ run = "" }) => [...run.matchAll(BUN_SCRIPT)].map((match) => scriptSchema.parse(match.groups).script))

const filesNeededBy = (scripts: readonly string[]): string[] => {
  const closure = importClosure(scripts)
  const importsFromRoot = closure.some((file) => importSpecifiers(file).some((specifier) => specifier.startsWith(ROOT_IMPORT)))

  return importsFromRoot ? [...closure, TSCONFIG] : closure
}

const SPARSE_JOBS = workflowPaths(".")
  .filter((file) => file.startsWith(".github/workflows/"))
  .flatMap((file) =>
    Object.entries(workflowJobsOf(file).jobs).flatMap(([id, job]) => {
      const { steps } = stepsSchema.parse(job)

      const listed = sparseCheckoutOf(steps)
      if (listed.length === 0) {
        return []
      }

      return [{ job: `${file} ${id}`, missing: filesNeededBy(scriptsRunBy(steps)).filter((path) => !listed.includes(path)) }]
    }),
  )

describe("the jobs that check out only some files", () => {
  it("check out every file their scripts import, and tsconfig.json when one of them imports through ~/, or Bun cannot run them", () => {
    expect(SPARSE_JOBS.map(({ job }) => job)).toStrictEqual(expect.arrayContaining([`${E2E_WORKFLOW} image`, `${JOURNEY_WORKFLOW} image`]))
    expect(SPARSE_JOBS.filter(({ missing }) => missing.length > 0)).toStrictEqual([])
  })
})
