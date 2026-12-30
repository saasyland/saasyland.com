import { API_BASE_PATH, API_ERROR_STATUS, API_HEADER, API_LIMIT, RATE_LIMIT } from "@saasyland/stack/api"
import { existsSync, globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { UserConfig } from "vite-plus"
import { describe, expect, it, vi } from "vite-plus/test"

import { bucketName, type resourceIds } from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { createNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PERFORMANCE } from "~/src/modules/_core/constants/performance"
import { POLISH_GLOSSARY } from "~/src/modules/_core/constants/polish-glossary"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LICENSE } from "~/src/modules/license/license.constants"

import {
  collectCliApiTables,
  collectCoverageScope,
  collectFlowTables,
  collectGlossaryTables,
  collectRepositoryFacts,
  collectSeededAccounts,
  collectSkillFiles,
  collectSonarStandIns,
  collectTestViewports,
  collectToolingTables,
  collectWorkerTables,
  readCheckSteps,
  readPublishedCourses,
} from "~/src/lib/build/repository-facts-collector"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readJson } from "~/src/lib/programs/read-json"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { neverTermText, polishGlossary } from "~/src/lib/translations/glossary-terms"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { FLOWS } from "~/e2e/data/flow-list"
import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import { TEST_COURSE_LICENSE, TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { VISUAL_LOCALES } from "~/e2e/data/visual"
import packageJson from "~/package.json"

const configWith = ({
  exclude = ["src/generated/**"],
  hookTimeout = 4000,
  lines = 90,
  reporter = ["text", "json-summary"],
}: { readonly exclude?: string[]; readonly hookTimeout?: number; readonly lines?: number; readonly reporter?: string[] } = {}) =>
  ({
    fmt: { printWidth: 120, tabWidth: 4 },
    lint: {
      rules: {
        "max-lines": ["error", { max: 500 }],
        "max-lines-per-function": ["error", { max: 80 }],
        "max-statements": ["error", { max: 15 }],
      },
    },
    test: {
      coverage: {
        exclude,
        include: ["src/**/*.ts"],
        reporter,
        reportsDirectory: "./reports",
        thresholds: { branches: 90, functions: 90, lines, statements: 90 },
      },
      projects: [{ test: { name: "node" } }, { test: { hookTimeout, name: "integration", testTimeout: 4000 } }],
    },
  }) satisfies UserConfig

const measured = (exclude: string[]): number => collectRepositoryFacts(configWith({ exclude }))([]).coverageFiles

describe(collectRepositoryFacts, () => {
  it("takes the year the build runs in, in UTC, so every machine prints the same year", () => {
    vi.useFakeTimers({ now: new Date("2032-01-01T01:00:00Z"), toFake: ["Date"] })

    expect(collectRepositoryFacts(configWith())([]).buildYear).toBe(2032)
  })

  it("reads the radius scale and the small text sizes from globals.css in pixels", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      radiusLgPixels: 8,
      radiusMdPixels: 6,
      radiusSmPixels: 4,
      textBodySmallPixels: 14,
      textLabelPixels: 12,
      textSpecPixels: 13,
    })
  })

  it("reads the coverage threshold, lint limits, formatter widths and test timeout from the Vite config", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      coverageThreshold: 90,
      integrationTestTimeoutSeconds: 4,
      linkCommentWords: CHECKS.COMMENTS.LINK_WORDS,
      maxLines: 500,
      maxLinesPerFunction: 80,
      maxStatements: 15,
      printWidth: 120,
      tabWidth: 4,
    })
  })

  it("reads the CLI licence API's path, header, label limit, bundle URL lifetime and rate limits from the contract", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      cliApiBasePath: API_BASE_PATH,
      cliApiBundleUrlTtlSeconds: API_LIMIT.BUNDLE_URL_TTL_SECONDS,
      cliApiLabelMaxLength: API_LIMIT.LABEL_MAX_LENGTH,
      cliApiMachineHeader: API_HEADER.MACHINE,
      cliApiRateLimitSeconds: RATE_LIMIT.PERIOD_SECONDS,
      cliApiRequestsPerAddress: RATE_LIMIT.REQUESTS_PER_ADDRESS,
      cliApiRequestsPerLicenseKey: RATE_LIMIT.REQUESTS_PER_LICENSE_KEY,
    })
  })

  it("reads the deployed Worker's limits of files and size that the build verification enforces", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      workerMaxFiles: PERFORMANCE.WORKER.MAX_FILES,
      workerMaxMebibytes: PERFORMANCE.WORKER.MAX_MEBIBYTES,
    })
  })

  it("reads the HTML budget of a prerendered page that the build verification enforces", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({ pageHtmlMaxKilobytes: PERFORMANCE.PAGE.HTML_MAX_KILOBYTES })
  })

  it("measures AGENTS.md as wc does, so the blog prints the size of the file agents read", () => {
    const source = readFileSync("AGENTS.md", "utf8")

    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      agentsFileBytes: new TextEncoder().encode(source).length,
      agentsFileLines: source.match(/\n/gu)?.length,
      agentsFileWords: source.match(/\S+/gu)?.length,
    })
  })

  it("counts the courses of the course curriculum, which publishes every course it holds", () => {
    const curriculum = createContentDirectory({ "courses.json": { courses: [{}, {}] } })
    const { courses } = readJson({ path: COURSE.CURRICULUM_FILE, schema: courseZodSchemas.courseDocument })

    expect(readPublishedCourses(join(curriculum, "courses.json"))).toBe(2)
    expect(new Set(courses.map(({ status }) => status))).toStrictEqual(new Set([COURSE.STATUS.PUBLISHED]))
    expect(collectRepositoryFacts(configWith())([]).publishedCourses).toBe(courses.length)
  })

  it("states the word budget of AGENTS.md and counts the rules it numbers", () => {
    expect(collectRepositoryFacts(configWith())([])).toMatchObject({
      agentsFileMaxWords: AGENT_FILES.AGENTS.MAX_WORDS,
      agentsFileRules: 12,
    })
  })

  it("counts the browser tests that Playwright lists", () => {
    const tests = [
      { skipped: false, spec: "a.spec.ts", title: "one" },
      { skipped: true, spec: "a.spec.ts", title: "two" },
    ]

    expect(collectRepositoryFacts(configWith())(tests).e2eTests).toBe(2)
  })

  it("keeps the coverage threshold the config had when it was read, even if the config changes before the browser tests arrive", () => {
    const config = configWith()
    const factsOf = collectRepositoryFacts(config)
    config.test.coverage.thresholds = { branches: 0, functions: 0, lines: 0, statements: 0 }

    expect(factsOf([]).coverageThreshold).toBe(90)
  })

  it("counts the flows of the inventory by status", () => {
    const facts = collectRepositoryFacts(configWith())([])

    expect(facts.flows).toBe(FLOWS.length)
    expect(facts.flowsCovered + facts.flowsMissing + facts.flowsToBuild).toBe(facts.flows)
    expect(facts.flowsCovered).toBe(FLOWS.filter(({ status }) => status === FLOW_STATUS.COVERED).length)
    expect(facts.flowsToBuild).toBe(FLOWS.filter(({ status }) => status === FLOW_STATUS.TO_BUILD).length)
  })

  it("prints the password of the seeded accounts from the browser test data", () => {
    expect(collectRepositoryFacts(configWith())([]).testPassword).toBe(TEST_PASSWORD)
  })

  it("counts the source files the coverage gate measures, without the files it leaves out", () => {
    expect(measured([])).toBe(globSync("src/**/*.ts").length)
    expect(measured([]) - measured(["src/lib/**"])).toBe(globSync("src/lib/**/*.ts").length)
  })

  it("finds the coverage summary in the configured reports directory", () => {
    expect(collectRepositoryFacts(configWith())([]).coverageSummaryPath).toBe("reports/coverage-summary.json")
  })

  it("refuses a coverage configuration that does not write the summary the landing page cites", () => {
    expect(() => collectRepositoryFacts(configWith({ reporter: ["text"] }))([])).toThrow("coverage summary report")
  })

  it("refuses coverage thresholds that the docs could not state as one number", () => {
    expect(() => collectRepositoryFacts(configWith({ lines: 95 }))([])).toThrow("one coverage threshold")
  })

  it("refuses test and hook timeouts that the docs could not state as one duration", () => {
    expect(() => collectRepositoryFacts(configWith({ hookTimeout: 8000 }))([])).toThrow("one timeout")
  })
})

describe(collectSeededAccounts, () => {
  it("lists every account the test seed creates once, with its role", () => {
    const accounts = collectSeededAccounts()

    expect(accounts.map(([email, role]) => ({ email, role }))).toStrictEqual(
      [...TEST_ACCOUNTS, TEST_LICENSED_ACCOUNT, TEST_COURSE_LICENSE.user].map(({ email, role }) => ({ email, role })),
    )
    expect(new Set(accounts.map(([email]) => email)).size).toBe(accounts.length)
  })

  it("names the tier of the seeded licence beside the licensed account only", () => {
    const tiers = new Map(collectSeededAccounts().map(([email, , licensed]) => [email, licensed]))

    expect(tiers.get(TEST_LICENSED_ACCOUNT.email)).toStrictEqual([TEST_LICENSE.tier])
    expect(tiers.get(TEST_COURSE_LICENSE.user.email)).toStrictEqual([TEST_COURSE_LICENSE.tier])

    for (const { email } of TEST_ACCOUNTS) {
      expect(tiers.get(email)).toStrictEqual([])
    }
  })
})

describe(collectCoverageScope, () => {
  it("names the files the coverage gate measures and leaves out, and the Vitest projects whose tests count toward it", () => {
    expect(collectCoverageScope(configWith())).toStrictEqual({
      exclude: ["src/generated/**"],
      include: ["src/**/*.ts"],
      projects: ["node", "integration"],
    })
  })
})

describe(collectFlowTables, () => {
  it("puts every flow in the table of its status once, grouped by feature", () => {
    const { covered, missing, toBuild } = collectFlowTables()
    const features = Object.values(FLOW_FEATURE)
    const rows = [...covered, ...missing, ...toBuild]

    expect(rows.map(([id]) => id).toSorted(codeUnitOrder)).toStrictEqual(FLOWS.map(({ id }) => id).toSorted(codeUnitOrder))

    for (const table of [covered, missing, toBuild]) {
      const order = table.map(([, feature]) => features.indexOf(feature))

      expect(order).toStrictEqual(order.toSorted((first, second) => first - second))
    }
  })

  it("names the tests that prove a covered flow and the partial evidence of a missing one", () => {
    const { covered, missing } = collectFlowTables()

    expect(covered).toContainEqual([
      "sign-up-and-verify",
      FLOW_FEATURE.ACCOUNT,
      expect.any(String),
      [
        "auth.spec.ts › email verification › a new account waits on the verify page without a session, and its link confirms the address and signs it in",
      ],
    ])
    expect(missing).toContainEqual([
      "cli-init-project",
      FLOW_FEATURE.CLI_API,
      expect.any(String),
      expect.stringMatching(/^The published CLI writes a project only from a bundle whose digest equals the one its release pinned/u),
      [],
    ])
  })

  it("counts each feature's flows by status", () => {
    const { features } = collectFlowTables()

    expect(features.map(([feature]) => feature)).toStrictEqual(Object.values(FLOW_FEATURE))

    for (const [feature, total, covered, missing, toBuild] of features) {
      expect(covered + missing + toBuild).toBe(total)
      expect(total).toBe(FLOWS.filter((flow) => flow.feature === feature).length)
    }
  })
})

describe("the facts about the repository", () => {
  it("gives the length, random bytes and bits of the nonces the site makes", () => {
    expect(REPOSITORY_FACTS).toMatchObject({ nonceBits: 128, nonceBytes: 16, nonceHexCharacters: createNonce().length })
  })

  it("counts at least one browser test in every spec file", () => {
    expect(REPOSITORY_FACTS.e2eTests).toBeGreaterThanOrEqual(REPOSITORY_FACTS.e2eSpecs)
  })

  it("lists the steps of bun run check in their order, each a script of package.json or vp check", () => {
    const steps = packageJson.scripts.check.split(" && ").map((command) => command.replace("bun run ", ""))

    expect(readCheckSteps()).toStrictEqual(steps)
    expect(steps.filter((step) => !Object.hasOwn(packageJson.scripts, step))).toStrictEqual(["vp check"])
  })

  it("reads the toolchain versions from .nvmrc and packageManager", () => {
    expect(readFileSync(".nvmrc", "utf8").trim()).toBe(REPOSITORY_FACTS.nodeVersion)
    expect(packageJson.packageManager).toBe(`bun@${REPOSITORY_FACTS.bunVersion}`)
  })

  it("cites paths the repository has and commands package.json defines", () => {
    const commands = Object.keys(packageJson.scripts).map((script) => `bun run ${script}`)

    for (const path of [
      REPOSITORY_FACTS.authIntegrationPath,
      REPOSITORY_FACTS.ciWorkflowPath,
      REPOSITORY_FACTS.e2eSpecsPath,
      REPOSITORY_FACTS.messagesPath,
    ]) {
      expect(existsSync(path)).toBe(true)
    }

    expect(commands).toContain(REPOSITORY_FACTS.coverageCommand)
    expect(commands).toContain(REPOSITORY_FACTS.i18nCheckCommand)
    expect(commands).toContain(REPOSITORY_FACTS.flowCheckCommand)
    expect(packageJson.scripts.check).toContain(REPOSITORY_FACTS.flowCheckCommand)
    expect(readFileSync(REPOSITORY_FACTS.ciWorkflowPath, "utf8")).toContain(REPOSITORY_FACTS.coverageCommand)
  })

  it("reads the schedule of the full browser run from its workflow", () => {
    expect(readFileSync(".github/workflows/e2e-full.yml", "utf8")).toContain(`cron: "${REPOSITORY_FACTS.e2eFullSchedule}"`)
  })

  it("reads the schedule of the journey suite from its workflow", () => {
    expect(readFileSync(".github/workflows/journey.yml", "utf8")).toContain(`cron: "${REPOSITORY_FACTS.journeySchedule}"`)
  })

  it("reads the schedule of the weekly updates report from its workflow", () => {
    expect(readFileSync(".github/workflows/updates.yml", "utf8")).toContain(`cron: "${REPOSITORY_FACTS.updatesSchedule}"`)
  })

  it("counts the shards the browser suite runs on from its workflow's matrix", () => {
    const shards = Array.from({ length: REPOSITORY_FACTS.e2eShards }, (_, index) => index + 1)

    expect(readFileSync(".github/workflows/e2e-reusable.yml", "utf8")).toContain(`shard: [${shards.join(", ")}]`)
  })

  it("counts the shards the unit, integration and component tests run on from the CI workflow's matrix", () => {
    const shards = Array.from({ length: REPOSITORY_FACTS.vitestShards }, (_, index) => index + 1)

    expect(readFileSync(REPOSITORY_FACTS.ciWorkflowPath, "utf8")).toContain(`shard: [${shards.join(", ")}]`)
  })
})

describe(collectSonarStandIns, () => {
  it("names what checks each recommended Sonar rule that the linter cannot run: oxlint rules, TypeScript errors, a Vitest option or nothing", () => {
    const rows = new Map(collectSonarStandIns())

    expect(rows.get("sonarjs/no-alphabetical-sort")).toStrictEqual(["typescript/require-array-sort-compare"])
    expect(rows.get("sonarjs/argument-type")).toStrictEqual(["TS2345"])
    expect(rows.get("sonarjs/assertions-in-tests")).toStrictEqual(["expect.requireAssertions"])
    expect(rows.get("sonarjs/function-return-type")).toStrictEqual([])
    expect(rows.size).toBe(Object.keys(SONARQUBE.STAND_INS).length)
  })
})

const FIXTURE_ENV = { AUTH_SECRET: { type: WORKERS.BINDING_TYPE.SECRET }, DB: { type: WORKERS.BINDING_TYPE.D1 } }

const FIXTURE_TEST_ENV = { ...FIXTURE_ENV, PROGRAM_ID: { type: WORKERS.BINDING_TYPE.TEXT } }

const FIXTURE_RESOURCES: Readonly<Record<string, ReturnType<typeof resourceIds>>> = {
  [ENVIRONMENT.NAME.DEVELOPMENT]: [
    { binding: "MEDIA", resource: "development-media" },
    { binding: "DB", resource: "development-db" },
  ],
  [ENVIRONMENT.NAME.PRODUCTION]: [{ binding: "DB", resource: "" }],
  [ENVIRONMENT.NAME.TEST]: [{ binding: "DB", resource: "test-db" }],
}

const readFixtureWorker = (mode: string) => ({ env: mode === ENVIRONMENT.NAME.TEST ? FIXTURE_TEST_ENV : FIXTURE_ENV })

const readFixtureResources = (mode: string) => FIXTURE_RESOURCES[mode] ?? []

describe(collectCliApiTables, () => {
  it("lists each endpoint the site serves with its full path, statuses and errors, each error once with its status, and the bundle bucket of every mode", () => {
    const { bundleBuckets, endpoints, errors } = collectCliApiTables()

    expect(endpoints).toHaveLength(LICENSE.API.ENDPOINTS.length)
    expect(endpoints).toContainEqual([
      `POST ${API_BASE_PATH}/activations`,
      ["201", "200"],
      expect.arrayContaining(["activationLimitReached"]),
    ])
    expect(errors.map(([code]) => code)).toStrictEqual([...new Set(endpoints.flatMap(([_endpoint, _statuses, codes]) => codes))])
    expect(errors).toContainEqual(["activationLimitReached", API_ERROR_STATUS.activationLimitReached])
    expect(bundleBuckets).toStrictEqual(
      Object.values(ENVIRONMENT.NAME).map((mode) => [mode, bucketName({ binding: LICENSE.BUNDLE.BINDING, mode })]),
    )
  })
})

describe(collectWorkerTables, () => {
  it("lists the resource of every binding in each mode and the modes that declare each secret and text variable, by name", () => {
    const { bindings, variables } = collectWorkerTables()

    expect(bindings.map(([name]) => name)).toStrictEqual(
      bindings.map(([name]) => name).toSorted((left, right) => left.localeCompare(right)),
    )
    expect(bindings).toContainEqual([
      LICENSE.BUNDLE.BINDING,
      ...[ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.TEST, ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION].map((mode) =>
        bucketName({ binding: LICENSE.BUNDLE.BINDING, mode }),
      ),
    ])
    expect(new Set(variables.map(([, type]) => type))).toStrictEqual(new Set([WORKERS.BINDING_TYPE.SECRET, WORKERS.BINDING_TYPE.TEXT]))
  })

  it("leaves a cell empty for a mode without the binding or its resource, and keeps the type of each variable", () => {
    expect(collectWorkerTables({ read: readFixtureWorker, readResources: readFixtureResources })).toStrictEqual({
      bindings: [
        ["DB", "development-db", "test-db", "", ""],
        ["MEDIA", "development-media", "", "", ""],
      ],
      variables: [
        ["AUTH_SECRET", WORKERS.BINDING_TYPE.SECRET, Object.values(ENVIRONMENT.NAME)],
        ["PROGRAM_ID", WORKERS.BINDING_TYPE.TEXT, [ENVIRONMENT.NAME.TEST]],
      ],
    })
  })
})

describe("collectFlowTables with given flows", () => {
  it("counts a missing flow's partial tests and its journey step as its evidence", () => {
    const { missing } = collectFlowTables([
      {
        feature: FLOW_FEATURE.ACCOUNT,
        id: "sign-in",
        journeySteps: ["signs in"],
        outcome: "An account signs in.",
        reason: "Waits on the journey.",
        status: FLOW_STATUS.MISSING,
        tests: [{ spec: "auth.spec.ts", title: "auth › signs in" }],
      },
    ])

    expect(missing).toStrictEqual([
      [
        "sign-in",
        FLOW_FEATURE.ACCOUNT,
        "An account signs in.",
        "Waits on the journey.",
        [`auth.spec.ts${PLAYWRIGHT.TITLE_SEPARATOR}auth › signs in`, `journey.spec.ts${PLAYWRIGHT.TITLE_SEPARATOR}signs in`],
      ],
    ])
  })
})

describe(collectToolingTables, () => {
  it("groups the locales that end sentences with the same marks, and names the packages of each skill source", () => {
    const { sentenceEndings, skillSources } = collectToolingTables()

    expect(sentenceEndings.map(({ locales }) => locales)).toStrictEqual([
      [
        I18N.SUPPORTED_LOCALE.DE_DE,
        I18N.SUPPORTED_LOCALE.EN_US,
        I18N.SUPPORTED_LOCALE.ES_ES,
        I18N.SUPPORTED_LOCALE.FR_FR,
        I18N.SUPPORTED_LOCALE.IT_IT,
        I18N.SUPPORTED_LOCALE.PL_PL,
        I18N.SUPPORTED_LOCALE.PT_BR,
        I18N.SUPPORTED_LOCALE.UK_UA,
      ],
      [I18N.SUPPORTED_LOCALE.JA_JP],
    ])
    expect(skillSources).toStrictEqual(Object.entries(SKILLS.SOURCES).map(([source, { packages }]) => [source, packages]))
  })
})

describe(collectSkillFiles, () => {
  it("reads the file of each skill of the repository's own, by name, without the vendor skills the lock holds", () => {
    const vendor = { computedHash: "a1", skillPath: `skills/resend/${AGENT_FILES.SKILL.FILE}`, source: "resend/resend-skills" }
    const root = createContentDirectory({
      [`${AGENT_FILES.AGENTS.SKILLS}/fix-bug/${AGENT_FILES.SKILL.FILE}`]: "# Fix a bug\n",
      [`${AGENT_FILES.AGENTS.SKILLS}/resend/${AGENT_FILES.SKILL.FILE}`]: "# Resend\n",
      [`${AGENT_FILES.AGENTS.SKILLS}/add-route/${AGENT_FILES.SKILL.FILE}`]: "# Add a route\n",
      [SKILLS.LOCK_FILE]: { skills: { resend: vendor } },
    })

    expect(collectSkillFiles(root)).toStrictEqual({ "add-route": "# Add a route\n", "fix-bug": "# Fix a bug\n" })
  })
})

describe(collectTestViewports, () => {
  it("prints the widths the browser tests use as text and lists the locales of the visual tests", () => {
    const { footerPhoneWidths, menuWindowWidth, textLayoutWidths, visualLocales, visualWidths } = collectTestViewports()

    for (const width of [...footerPhoneWidths, menuWindowWidth, ...textLayoutWidths, ...visualWidths]) {
      expect(width).toMatch(/^\d+$/u)
    }

    expect(visualLocales).toStrictEqual([...VISUAL_LOCALES])
  })
})

describe(collectGlossaryTables, () => {
  it("prints each term a glossary never allows without its stem mark, and the Polish terms preferred elsewhere", () => {
    const { glossaryTables, polishContextTerms } = collectGlossaryTables()

    expect(glossaryTables.polishTerms).toStrictEqual(
      POLISH_GLOSSARY.TERMS.map(([meaning, preferred, never]) => [meaning, preferred, never.map((term) => neverTermText(term))]),
    )
    expect(polishContextTerms).toStrictEqual(polishGlossary.contextTerms)
  })
})
