import { API_BASE_PATH, API_ENDPOINT, API_ERROR_STATUS, API_HEADER, API_LIMIT, RATE_LIMIT } from "@saasyland/stack/api"
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs"
import { posix } from "node:path"
import * as zod from "zod"

import { BINDING_TYPE, bucketNames, databaseName, readWorker, resourceIds } from "~/src/platform/cloudflare-config"
import { SECRET_PLACEHOLDER_BRACKETS, SECRET_PLACEHOLDER_WORDS } from "~/src/platform/deploy-secrets"
import { SYSTEM_DIRECTORIES } from "~/src/platform/executables"
import { type BrowserTest, FLOWS, TITLE_SEPARATOR, testLabel } from "~/src/platform/flow-inventory"
import { LINK_COMMENT_WORDS } from "~/src/platform/lint/code-style-plugin"
import { LINT_EXCEPTIONS, LINT_EXCEPTION_CRITERIA, LINT_PRINTED_CRITERIA } from "~/src/platform/lint/exceptions"
import { SONAR_COVERAGE, SONAR_LINTED_RULES, SONAR_PLUGIN, SONAR_TYPE_AWARE_RULES, type SonarCoverage } from "~/src/platform/lint/sonar"
import { IMMUTABLE_CACHE_SECONDS } from "~/src/platform/static-files"
import { UPDATES_ISSUE_TITLE, readMinimumReleaseAge } from "~/src/platform/toolchain/dependencies"
import { AUDIT_EXCEPTION_MAX_DAYS, BLOCKING_SEVERITIES } from "~/src/platform/toolchain/dependency-audit"
import { PLAYWRIGHT_DISTRIBUTION, playwrightImage } from "~/src/platform/toolchain/playwright-image"
import { AGENTS_SKILLS, SKILL_DESCRIPTION_BUDGET, SKILL_FILE, SKILL_SOURCES } from "~/src/platform/toolchain/skills"
import { readSkillsLock } from "~/src/platform/toolchain/skills-lock"
import { FORMS_OF_ADDRESS } from "~/src/platform/translations/forms-of-address"
import { GERMAN_NAMES, GERMAN_PHRASES, GERMAN_TERMS } from "~/src/platform/translations/german-glossary"
import {
  CONTROL_ELEMENTS,
  HEADING_ELEMENTS,
  HEADING_STYLES,
  LABEL_STYLE,
  SENTENCE_ENDINGS,
  VALUE_ELEMENT,
} from "~/src/platform/translations/heading-punctuation"
import { NO_BREAK_SPACES } from "~/src/platform/translations/no-break-spaces"
import { VERSION_CONNECTORS } from "~/src/platform/translations/package-versions"
import { POLISH_NAMES, POLISH_PHRASES, POLISH_TERMS } from "~/src/platform/translations/polish-glossary"

import {
  AGENTS_FILE,
  AGENTS_FILE_MAX_WORDS,
  AGENTS_FILE_RULES_HEADING,
  SKILL_DESCRIPTION_MAX_LENGTH,
  SKILL_MAX_LINES,
} from "~/src/modules/_core/constants/agent-files"
import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { CURRENCY_CODES } from "~/src/modules/_core/constants/currency"
import { PAGE_HTML_MAX_KILOBYTES, WORKER_MAX_FILES, WORKER_MAX_MEBIBYTES } from "~/src/modules/_core/constants/performance"
import { MILLISECONDS_PER_SECOND, SECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { COURSE_CURRICULUM_FILE } from "~/src/modules/course/course.constants"
import { BUNDLE_BINDING, LICENSE_API_ENDPOINTS } from "~/src/modules/license/license.constants"
import { LOCAL_ADMIN } from "~/src/modules/user/user.constants"

import { CLI_CONTRACT_PACKAGE } from "~/src/data/cli"

import { countWords } from "~/src/lib/word-count"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { FLOW_FEATURE, FLOW_STATUS, type Flow } from "~/e2e/data/flows"
import { TEST_COURSE_LICENSE, TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { FOOTER_PHONE_WIDTHS, MENU_WINDOW_WIDTH, TEXT_LAYOUT_VIEWPORTS } from "~/e2e/data/viewports"
import { VISUAL_LOCALES, VISUAL_MAX_DIFF_PIXEL_RATIO, VISUAL_VIEWPORTS } from "~/e2e/data/visual"
import playwrightConfig, { CI_RETRIES, CI_WORKERS, DEV_RETRIES, LOCAL_WORKERS, PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

const E2E_FULL_WORKFLOW = ".github/workflows/e2e-full.yml"
const E2E_WORKFLOW = ".github/workflows/e2e-reusable.yml"
const JOURNEY_WORKFLOW = ".github/workflows/journey.yml"
const CI_WORKFLOW = ".github/workflows/ci.yml"
const UPDATES_WORKFLOW = ".github/workflows/updates.yml"
const MESSAGES_PATH = "messages/"
const AUTH_INTEGRATION_PATH = "src/integrations/better-auth"
const COVERAGE_COMMAND = "bun run test:coverage"
const FLOW_CHECK_COMMAND = "bun run check:flows"
const I18N_CHECK_COMMAND = "bun run check:i18n"
const COVERAGE_SUMMARY_REPORTER = "json-summary"
const COVERAGE_SUMMARY_FILE = "coverage-summary.json"
const JOURNEY_SPEC = "journey.spec.ts"
const GLOBAL_STYLESHEET = "src/presentation/styles/globals.css"
const PIXELS_PER_REM = 16
const PERCENT = 100
const VISUAL_SCREENSHOTS = "e2e/specs/__screenshots__/**/*.png"
const MODULES_PATH = "src/modules"
const SERVER_FUNCTION_SOURCES = ["src/lib/*.ts", "src/integrations/*/*.ts"]
const SERVER_FUNCTION = "createServerFn"
const EXPORTED_SERVER_FUNCTION = /export const (?<name>\w+) = createServerFn\(/gu
const HANDLER_CALL = ".handler("

const BUN_PACKAGE_MANAGER = /^bun@(?<version>\S+)$/u
const WORKFLOW_CRON = /cron:\s*"(?<schedule>[^"]+)"/u
const SHARD_MATRIX = /^ +shard: \[(?<shards>[\d, ]+)\]$/mu
const AGENTS_RULES_SECTION = new RegExp(String.raw`^${AGENTS_FILE_RULES_HEADING}\n(?<rules>[\s\S]*?)\n## `, "mu")
const NUMBERED_ITEM = /^\d+\. /gmu
const BASE_RADIUS = /--radius:\s*(?<rem>[\d.]+)rem;/u
const RADIUS_STEP = /--radius-(?<step>sm|md|lg):\s*(?:calc\(var\(--radius\) \* (?<factor>[\d.]+)\)|var\(--radius\));/gu
const TABLE_DECLARATION = /sqliteTable\(\s*"(?<table>\w+)"/gu
const AUTHORIZED_CALL = /\bauthorized\((?:\{[^)]*\})?\)/u
const PERMISSION_ENTRY = /(?<!\w)(?<resource>\w+): \[(?<actions>[^\]]*)\]/gu
const QUOTED_ACTION = /"(?<action>[\w-]+)"/gu
const SMALL_TEXT = /--text-(?<token>body-sm|spec|label):\s*(?<rem>[\d.]+)rem;/gu

const packageSchema = zod.object({ version: zod.string() })
const enginesSchema = zod.object({ engines: zod.object({ node: zod.string() }) })
const rootPackageSchema = zod.object({ packageManager: zod.string() })
const checkScriptSchema = zod.object({ scripts: zod.object({ check: zod.string() }) })
const SCRIPT_STEP_SEPARATOR = " && "
const BUN_RUN_PREFIX = /^bun run /u
const versionMatchSchema = zod.object({ version: zod.string() })
const scheduleMatchSchema = zod.object({ schedule: zod.string() })
const shardsMatchSchema = zod.object({ shards: zod.string() })
const agentsRulesSchema = zod.object({ rules: zod.string() })
const baseRadiusSchema = zod.object({ rem: zod.coerce.number() })
const radiusStepSchema = zod.object({ factor: zod.coerce.number().default(1), step: zod.enum(["sm", "md", "lg"]) })
const radiusScaleSchema = zod.object({ lg: zod.number(), md: zod.number(), sm: zod.number() })
const smallTextSchema = zod.object({ "body-sm": zod.number(), label: zod.number(), spec: zod.number() })
const nameMatchSchema = zod.object({ name: zod.string() })
const tableMatchSchema = zod.object({ table: zod.string() })
const permissionEntrySchema = zod.object({ actions: zod.string(), resource: zod.string() })
const quotedActionSchema = zod.object({ action: zod.string() })

const maxRuleSchema = zod.tuple([zod.string(), zod.object({ max: zod.number() })])

const thresholdsSchema = zod
  .object({ branches: zod.number(), functions: zod.number(), lines: zod.number(), statements: zod.number() })
  .refine(
    ({ branches, functions, lines, statements }) => [branches, functions, statements].every((threshold) => threshold === lines),
    "The docs state one coverage threshold for all four metrics",
  )

const timeoutsSchema = zod
  .object({ hookTimeout: zod.number(), testTimeout: zod.number() })
  .refine(({ hookTimeout, testTimeout }) => hookTimeout === testTimeout, "The docs state one timeout for integration tests and hooks")

const timedProjectSchema = zod.object({ test: timeoutsSchema })

const projectWithTimeoutSchema = zod.object({ test: zod.object({ testTimeout: zod.number() }) })

const rulesSchema = zod.object({ "max-lines": maxRuleSchema, "max-lines-per-function": maxRuleSchema, "max-statements": maxRuleSchema })

const coverageSchema = zod
  .object({ reporter: zod.array(zod.string()), reportsDirectory: zod.string(), thresholds: thresholdsSchema })
  .refine(({ reporter }) => reporter.includes(COVERAGE_SUMMARY_REPORTER), "The landing page cites the coverage summary report")

const coverageScopeSchema = zod.object({ exclude: zod.array(zod.string()), include: zod.array(zod.string()) })

const testSchema = zod.object({ coverage: coverageSchema.and(coverageScopeSchema), projects: zod.array(zod.unknown()) })

const namedProjectSchema = zod.object({ test: zod.object({ name: zod.string() }) })

const playwrightSchema = zod.object({ testDir: zod.string() })

const configSchema = zod.object({
  fmt: zod.object({ printWidth: zod.number(), tabWidth: zod.number() }),
  lint: zod.object({ rules: rulesSchema }),
  test: testSchema,
})

const countFiles = (pattern: string): number => globSync(pattern).length

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const versionOf = (packageName: string): string => packageSchema.parse(readJson(`node_modules/${packageName}/package.json`)).version

const majorVersionOf = (packageName: string): number => {
  const [major] = versionOf(packageName).split(".")

  return Number(major)
}

const readCliNodeEngine = (): string => enginesSchema.parse(readJson(`node_modules/${CLI_CONTRACT_PACKAGE}/package.json`)).engines.node

export const readCheckSteps = (): readonly string[] =>
  checkScriptSchema
    .parse(readJson("package.json"))
    .scripts.check.split(SCRIPT_STEP_SEPARATOR)
    .map((step) => step.replace(BUN_RUN_PREFIX, ""))

const readBunVersion = (): string => {
  const { packageManager } = rootPackageSchema.parse(readJson("package.json"))

  return versionMatchSchema.parse(BUN_PACKAGE_MANAGER.exec(packageManager)?.groups).version
}

const readSchedule = (path: string): string => {
  const workflow = readFileSync(path, "utf8")

  return scheduleMatchSchema.parse(WORKFLOW_CRON.exec(workflow)?.groups).schedule
}

const readShards = (path: string): number => {
  const workflow = readFileSync(path, "utf8")

  return shardsMatchSchema.parse(SHARD_MATRIX.exec(workflow)?.groups).shards.split(",").length
}

const readAgentsFile = () => {
  const source = readFileSync(AGENTS_FILE, "utf8")
  const { rules } = agentsRulesSchema.parse(AGENTS_RULES_SECTION.exec(source)?.groups)

  return {
    agentsFileBytes: Buffer.byteLength(source),
    agentsFileLines: source.trimEnd().split("\n").length,
    agentsFileMaxWords: AGENTS_FILE_MAX_WORDS,
    agentsFileRules: [...rules.matchAll(NUMBERED_ITEM)].length,
    agentsFileWords: countWords(source),
  }
}

const readRadiusScale = () => {
  const stylesheet = readFileSync(GLOBAL_STYLESHEET, "utf8")
  const base = baseRadiusSchema.parse(BASE_RADIUS.exec(stylesheet)?.groups).rem * PIXELS_PER_REM
  const steps = [...stylesheet.matchAll(RADIUS_STEP)].map((match) => radiusStepSchema.parse(match.groups))

  return radiusScaleSchema.parse(Object.fromEntries(steps.map(({ factor, step }) => [step, base * factor])))
}

const readSmallText = () => {
  const stylesheet = readFileSync(GLOBAL_STYLESHEET, "utf8")

  return smallTextSchema.parse(
    Object.fromEntries(
      [...stylesheet.matchAll(SMALL_TEXT)].map((match) => [match.groups?.["token"], Number(match.groups?.["rem"]) * PIXELS_PER_REM]),
    ),
  )
}

const findTimedProject = (projects: readonly unknown[]) =>
  timedProjectSchema.parse(projects.find((project) => projectWithTimeoutSchema.safeParse(project).success))

const SERVED_API_ENDPOINTS = LICENSE_API_ENDPOINTS.map((name) => API_ENDPOINT[name])

export const collectCliApiTables = () => ({
  bundleBuckets: bucketNames(BUNDLE_BINDING),
  endpoints: SERVED_API_ENDPOINTS.map(
    ({ errors, method, route, statuses }) => [`${method} ${API_BASE_PATH}${route}`, statuses.map(String), [...errors]] as const,
  ),
  errors: [...new Set(SERVED_API_ENDPOINTS.flatMap(({ errors }) => errors))].map((code) => [code, API_ERROR_STATUS[code]] as const),
})

export type CliApiTables = ReturnType<typeof collectCliApiTables>

const WORKER_VARIABLE_TYPES = new Set<string>([BINDING_TYPE.SECRET, BINDING_TYPE.TEXT])
const WORKER_MODES = Object.values(ENVIRONMENT)

type WorkerReader = (mode: string) => { readonly env: Readonly<Record<string, { readonly type: string }>> }

type ResourceReader = (mode: string) => readonly { readonly binding: string; readonly resource?: string | undefined }[]

export const collectWorkerTables = ({
  read = readWorker,
  readResources = resourceIds,
}: { readonly read?: WorkerReader; readonly readResources?: ResourceReader } = {}) => {
  const variables = WORKER_MODES.flatMap((mode) =>
    Object.entries(read(mode).env).flatMap(([name, { type }]) => (WORKER_VARIABLE_TYPES.has(type) ? [{ mode, name, type }] : [])),
  )
  const resourcesIn = (mode: string): Map<string, string> =>
    new Map(readResources(mode).map(({ binding, resource }) => [binding, resource ?? ""]))
  const development = resourcesIn(ENVIRONMENT.DEVELOPMENT)
  const test = resourcesIn(ENVIRONMENT.TEST)
  const preview = resourcesIn(ENVIRONMENT.PREVIEW)
  const production = resourcesIn(ENVIRONMENT.PRODUCTION)

  return {
    bindings: [...development]
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([name, resource]) => [name, resource, test.get(name) ?? "", preview.get(name) ?? "", production.get(name) ?? ""] as const),
    variables: Object.entries(Object.fromEntries(variables.map(({ name, type }) => [name, type])))
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([name, type]) => [name, type, variables.filter((variable) => variable.name === name).map(({ mode }) => mode)] as const),
  }
}

export type WorkerTables = ReturnType<typeof collectWorkerTables>

export const collectSeededAccounts = () => [
  ...TEST_ACCOUNTS.map(({ email, role }) => [email, role, []] as const),
  [TEST_LICENSED_ACCOUNT.email, TEST_LICENSED_ACCOUNT.role, [TEST_LICENSE.tier]] as const,
  [TEST_COURSE_LICENSE.user.email, TEST_COURSE_LICENSE.user.role, [TEST_COURSE_LICENSE.tier]] as const,
]

export type SeededAccounts = ReturnType<typeof collectSeededAccounts>

const coveredBy = ({ coverage, rule }: { readonly coverage: SonarCoverage; readonly rule: string }): readonly string[] => {
  if (coverage.by === SONAR_COVERAGE.NATIVE) {
    return coverage.rules
  }

  if (coverage.by === SONAR_COVERAGE.TYPE_CHECK) {
    return coverage.codes
  }

  if (coverage.by === SONAR_COVERAGE.TEST_RUN) {
    return coverage.options
  }

  return coverage.by === SONAR_COVERAGE.SONAR ? [`${SONAR_PLUGIN}/${rule}`] : []
}

export const collectSonarTypeAwareRules = () =>
  Object.entries(SONAR_TYPE_AWARE_RULES).map(
    ([rule, coverage]: [string, SonarCoverage]) => [`${SONAR_PLUGIN}/${rule}`, coveredBy({ coverage, rule })] as const,
  )

export type SonarTypeAwareRules = ReturnType<typeof collectSonarTypeAwareRules>

const sonarRulesCoveredBy = (by: SonarCoverage["by"]): number =>
  Object.values(SONAR_TYPE_AWARE_RULES).filter((coverage: SonarCoverage) => coverage.by === by).length

const flowsWith = (status: Flow["status"]): number => FLOWS.filter((flow) => flow.status === status).length

const FLOW_FEATURES = Object.values(FLOW_FEATURE)

const byFeature = (first: Flow, second: Flow): number => FLOW_FEATURES.indexOf(first.feature) - FLOW_FEATURES.indexOf(second.feature)

const coveredRow = (flow: Flow) => {
  if (flow.status !== FLOW_STATUS.COVERED) {
    return []
  }

  return [[flow.id, flow.feature, flow.outcome, flow.tests.map((test) => testLabel(test))] as const]
}

const journeyEvidence = (flow: Flow): string[] => ("journey" in flow ? [`${JOURNEY_SPEC}${TITLE_SEPARATOR}${flow.journey}`] : [])

const missingRow = (flow: Flow) => {
  if (flow.status !== FLOW_STATUS.MISSING) {
    return []
  }

  const partial = "tests" in flow ? flow.tests.map((test) => testLabel(test)) : []

  return [[flow.id, flow.feature, flow.outcome, flow.reason, [...partial, ...journeyEvidence(flow)]] as const]
}

const toBuildRow = (flow: Flow) => {
  if (flow.status !== FLOW_STATUS.TO_BUILD) {
    return []
  }

  return [[flow.id, flow.feature, flow.outcome, flow.reason] as const]
}

export const collectFlowTables = (flows: readonly Flow[] = FLOWS) => {
  const sorted = flows.toSorted(byFeature)

  return {
    covered: sorted.flatMap((flow) => coveredRow(flow)),
    features: FLOW_FEATURES.map((feature) => {
      const ofFeature = flows.filter((flow) => flow.feature === feature)
      const count = (status: Flow["status"]): number => ofFeature.filter((flow) => flow.status === status).length

      return [feature, ofFeature.length, count(FLOW_STATUS.COVERED), count(FLOW_STATUS.MISSING), count(FLOW_STATUS.TO_BUILD)] as const
    }),
    missing: sorted.flatMap((flow) => missingRow(flow)),
    toBuild: sorted.flatMap((flow) => toBuildRow(flow)),
  }
}

export type FlowTables = ReturnType<typeof collectFlowTables>

interface UseCase {
  readonly checks: readonly string[]
  readonly module: string
  readonly name: string
  readonly serverFunction: boolean
}

const readUseCase = ({ module, path }: { readonly module: string; readonly path: string }): UseCase => {
  const source = readFileSync(path, "utf8")

  return {
    checks: [...(AUTHORIZED_CALL.exec(source) ?? [])],
    module,
    name: posix.basename(path, ".ts"),
    serverFunction: source.includes(SERVER_FUNCTION),
  }
}

const readServerFunctions = (path: string): UseCase[] => {
  const source = readFileSync(path, "utf8")

  return [...source.matchAll(EXPORTED_SERVER_FUNCTION)].map(({ groups, index }) => ({
    checks: [...(AUTHORIZED_CALL.exec(source.slice(index, source.indexOf(HANDLER_CALL, index))) ?? [])],
    module: posix.dirname(path),
    name: nameMatchSchema.parse(groups).name,
    serverFunction: true,
  }))
}

const permissionsOf = (check: string): string[] =>
  [...check.matchAll(PERMISSION_ENTRY)].flatMap(({ groups }) => {
    const { actions, resource } = permissionEntrySchema.parse(groups)

    return [...actions.matchAll(QUOTED_ACTION)].map((action) => `${resource}.${quotedActionSchema.parse(action.groups).action}`)
  })

const compareText = (first: string, second: string): number => first.localeCompare(second)

export const collectModuleTables = ({
  root = MODULES_PATH,
  serverFunctionSources = SERVER_FUNCTION_SOURCES,
}: { readonly root?: string; readonly serverFunctionSources?: readonly string[] } = {}) => {
  const modules = readdirSync(root)
    .filter((module) => existsSync(posix.join(root, module, `${module}.schema.ts`)))
    .toSorted(compareText)
  const useCases = modules.flatMap((module) =>
    globSync(posix.join(root, module, "use-cases", "*.ts"))
      .toSorted(compareText)
      .map((path) => readUseCase({ module, path })),
  )
  const serverFunctions = globSync([...serverFunctionSources])
    .toSorted(compareText)
    .flatMap((path) => readServerFunctions(path))
  const callable = [...useCases, ...serverFunctions]
  const checks = [...new Set(callable.flatMap((useCase) => useCase.checks))].toSorted(compareText)

  return {
    checkedPermissions: [...new Set(checks.flatMap((check) => permissionsOf(check)))].toSorted(compareText),
    modules: modules.map(
      (module) =>
        [
          module,
          [...readFileSync(posix.join(root, module, `${module}.schema.ts`), "utf8").matchAll(TABLE_DECLARATION)].map(
            ({ groups }) => tableMatchSchema.parse(groups).table,
          ),
          useCases.filter((useCase) => useCase.module === module).map(({ name }) => name),
        ] as const,
    ),
    permissions: checks.map(
      (check) => [check, callable.filter((useCase) => useCase.checks.includes(check)).map(({ name }) => name)] as const,
    ),
    plainUseCases: useCases.filter(({ serverFunction }) => !serverFunction).map(({ name }) => name),
    publicUseCases: callable.filter((useCase) => useCase.serverFunction && useCase.checks.length === 0).map(({ name }) => name),
    serverFunctions: serverFunctions.map(({ name }) => name),
  }
}

export type ModuleTables = ReturnType<typeof collectModuleTables>

const curriculumSchema = zod.object({ courses: zod.array(zod.unknown()) })

export const readPublishedCourses = (path = COURSE_CURRICULUM_FILE): number =>
  curriculumSchema.parse(JSON.parse(readFileSync(path, "utf8"))).courses.length

export const collectRepositoryFacts = (config: unknown) => {
  const { fmt, lint, test } = configSchema.parse(config)
  const e2eSpecsPath = posix.join(PLAYWRIGHT_CONFIG_DIRECTORY, playwrightSchema.parse(playwrightConfig).testDir)
  const [, maxLines] = lint.rules["max-lines"]
  const [, maxLinesPerFunction] = lint.rules["max-lines-per-function"]
  const [, maxStatements] = lint.rules["max-statements"]
  const radius = readRadiusScale()
  const smallText = readSmallText()

  return (browserTests: readonly BrowserTest[]) => ({
    ...readAgentsFile(),
    assetCacheDays: IMMUTABLE_CACHE_SECONDS / SECONDS_PER_DAY,
    authIntegrationPath: AUTH_INTEGRATION_PATH,
    buildYear: new Date().getUTCFullYear(),
    bunVersion: readBunVersion(),
    ciWorkflowPath: CI_WORKFLOW,
    cliApiBasePath: API_BASE_PATH,
    cliApiBundleUrlTtlSeconds: API_LIMIT.BUNDLE_URL_TTL_SECONDS,
    cliApiLabelMaxLength: API_LIMIT.LABEL_MAX_LENGTH,
    cliApiMachineHeader: API_HEADER.MACHINE,
    cliApiRateLimitSeconds: RATE_LIMIT.PERIOD_SECONDS,
    cliApiRequestsPerAddress: RATE_LIMIT.REQUESTS_PER_ADDRESS,
    cliApiRequestsPerLicenseKey: RATE_LIMIT.REQUESTS_PER_LICENSE_KEY,
    cliNodeEngine: readCliNodeEngine(),
    countries: COUNTRIES.length,
    coverageCommand: COVERAGE_COMMAND,
    coverageFiles: globSync(test.coverage.include, { exclude: test.coverage.exclude }).length,
    coverageSummaryPath: posix.join(test.coverage.reportsDirectory, COVERAGE_SUMMARY_FILE),
    coverageThreshold: test.coverage.thresholds.lines,
    currencies: CURRENCY_CODES.length,
    databaseDevelopment: databaseName(ENVIRONMENT.DEVELOPMENT),
    databasePreview: databaseName(ENVIRONMENT.PREVIEW),
    databaseProduction: databaseName(ENVIRONMENT.PRODUCTION),
    databaseTest: databaseName(ENVIRONMENT.TEST),
    e2eFullSchedule: readSchedule(E2E_FULL_WORKFLOW),
    e2eShards: readShards(E2E_WORKFLOW),
    e2eSpecs: countFiles(`${e2eSpecsPath}/*.spec.ts`),
    e2eSpecsPath,
    e2eTests: browserTests.length,
    flowCheckCommand: FLOW_CHECK_COMMAND,
    flows: FLOWS.length,
    flowsCovered: flowsWith(FLOW_STATUS.COVERED),
    flowsMissing: flowsWith(FLOW_STATUS.MISSING),
    flowsToBuild: flowsWith(FLOW_STATUS.TO_BUILD),
    i18nCheckCommand: I18N_CHECK_COMMAND,
    integrationTestTimeoutSeconds: findTimedProject(test.projects).test.testTimeout / MILLISECONDS_PER_SECOND,
    journeySchedule: readSchedule(JOURNEY_WORKFLOW),
    linkCommentWords: LINK_COMMENT_WORDS,
    localAdminEmail: LOCAL_ADMIN.EMAIL,
    localAdminPassword: LOCAL_ADMIN.DEFAULT_PASSWORD,
    maxLines: maxLines.max,
    maxLinesPerFunction: maxLinesPerFunction.max,
    maxStatements: maxStatements.max,
    messagesPath: MESSAGES_PATH,
    minimumReleaseAgeDays: readMinimumReleaseAge(".") / SECONDS_PER_DAY,
    nodeVersion: readFileSync(".nvmrc", "utf8").trim(),
    pageHtmlMaxKilobytes: PAGE_HTML_MAX_KILOBYTES,
    playwrightCiRetries: CI_RETRIES,
    playwrightCiWorkers: CI_WORKERS,
    playwrightImage: playwrightImage({ distribution: PLAYWRIGHT_DISTRIBUTION.E2E, version: versionOf("@playwright/test") }),
    playwrightLocalRetries: DEV_RETRIES,
    playwrightLocalWorkers: LOCAL_WORKERS,
    printWidth: fmt.printWidth,
    publishedCourses: readPublishedCourses(),
    radiusLgPixels: radius.lg,
    radiusMdPixels: radius.md,
    radiusSmPixels: radius.sm,
    reactMajor: majorVersionOf("react"),
    skillDescriptionBudget: SKILL_DESCRIPTION_BUDGET,
    skillDescriptionMaxLength: SKILL_DESCRIPTION_MAX_LENGTH,
    skillMaxLines: SKILL_MAX_LINES,
    sonarLintedRules: SONAR_LINTED_RULES.length,
    sonarTypeAwareRules: Object.keys(SONAR_TYPE_AWARE_RULES).length,
    sonarUncoveredRules: sonarRulesCoveredBy(SONAR_COVERAGE.NONE),
    tabWidth: fmt.tabWidth,
    tanstackTableMajor: majorVersionOf("@tanstack/react-table"),
    testFiles: countFiles("src/**/*.{test,spec}.{ts,tsx}"),
    testPassword: TEST_PASSWORD,
    textBodySmallPixels: smallText["body-sm"],
    textLabelPixels: smallText.label,
    textSpecPixels: smallText.spec,
    timezones: TIMEZONES.length,
    uiComponents: countFiles("src/presentation/components/shadcn/*.tsx"),
    updatesIssueTitle: UPDATES_ISSUE_TITLE,
    updatesSchedule: readSchedule(UPDATES_WORKFLOW),
    visualBrowserImage: playwrightImage({ distribution: PLAYWRIGHT_DISTRIBUTION.VISUAL, version: versionOf("@playwright/test") }),
    visualMaxDiffPercent: VISUAL_MAX_DIFF_PIXEL_RATIO * PERCENT,
    visualScreenshots: countFiles(VISUAL_SCREENSHOTS),
    vitestShards: readShards(CI_WORKFLOW),
    workerMaxFiles: WORKER_MAX_FILES,
    workerMaxMebibytes: WORKER_MAX_MEBIBYTES,
  })
}

export type RepositoryFacts = ReturnType<ReturnType<typeof collectRepositoryFacts>>

export const collectCoverageScope = (config: unknown) => {
  const { test } = configSchema.parse(config)

  return {
    exclude: test.coverage.exclude,
    include: test.coverage.include,
    projects: test.projects.map((project) => namedProjectSchema.parse(project).test.name),
  }
}

export type CoverageScope = ReturnType<typeof collectCoverageScope>

export const collectToolingTables = () => ({
  auditBlockingSeverities: BLOCKING_SEVERITIES,
  auditExceptionMaxDays: AUDIT_EXCEPTION_MAX_DAYS,
  controlElements: CONTROL_ELEMENTS,
  formsOfAddress: FORMS_OF_ADDRESS,
  headingElements: HEADING_ELEMENTS,
  headingStyles: HEADING_STYLES,
  labelStyle: LABEL_STYLE,
  lintExceptionCriteria: LINT_EXCEPTION_CRITERIA,
  lintExceptions: LINT_EXCEPTIONS,
  lintPrintedCriteria: LINT_PRINTED_CRITERIA,
  noBreakSpaces: NO_BREAK_SPACES,
  secretPlaceholderBrackets: SECRET_PLACEHOLDER_BRACKETS,
  secretPlaceholderWords: SECRET_PLACEHOLDER_WORDS,
  sentenceEndings: [...new Set(Object.values(SENTENCE_ENDINGS))].map((endings) => ({
    endings,
    locales: Object.entries(SENTENCE_ENDINGS).flatMap(([locale, localeEndings]) => (localeEndings === endings ? [locale] : [])),
  })),
  skillSources: Object.entries(SKILL_SOURCES).map(([source, { packages }]) => [source, packages] as const),
  systemDirectories: SYSTEM_DIRECTORIES,
  valueElement: VALUE_ELEMENT,
  versionConnectors: VERSION_CONNECTORS,
})

export type ToolingTables = ReturnType<typeof collectToolingTables>

export const collectTestViewports = () => ({
  footerPhoneWidths: FOOTER_PHONE_WIDTHS.map(String),
  menuWindowWidth: String(MENU_WINDOW_WIDTH),
  textLayoutWidths: TEXT_LAYOUT_VIEWPORTS.map(({ width }) => String(width)),
  visualLocales: [...VISUAL_LOCALES],
  visualWidths: Object.values(VISUAL_VIEWPORTS).map(({ width }) => String(width)),
})

export type TestViewports = ReturnType<typeof collectTestViewports>

type GlossaryRow = readonly [meaning: string, preferred: readonly string[], never: readonly string[]]

export const collectGlossaryTables = async () => {
  const { POLISH_GLOSSARY, neverTermText } = await import("~/src/platform/translations/glossary-terms")
  const table = (rows: readonly GlossaryRow[]) =>
    rows.map(([meaning, preferred, never]) => [meaning, preferred, never.map((term) => neverTermText(term))] as const)

  return {
    glossaryTables: {
      germanNames: table(GERMAN_NAMES),
      germanPhrases: table(GERMAN_PHRASES),
      germanTerms: table(GERMAN_TERMS),
      polishNames: table(POLISH_NAMES),
      polishPhrases: table(POLISH_PHRASES),
      polishTerms: table(POLISH_TERMS),
    },
    polishContextTerms: POLISH_GLOSSARY.contextTerms,
  }
}

export type GlossaryTables = Awaited<ReturnType<typeof collectGlossaryTables>>["glossaryTables"]

export const collectSkillFiles = (root: string): Readonly<Record<string, string>> => {
  const locked = readSkillsLock(root)

  return Object.fromEntries(
    globSync(`${AGENTS_SKILLS}/*/${SKILL_FILE}`, { cwd: root })
      .map((path) => [posix.basename(posix.dirname(path)), path] as const)
      .filter(([name]) => !Object.hasOwn(locked, name))
      .map(([name, path]) => [name, readFileSync(posix.join(root, path), "utf8")] as const)
      .toSorted(([left], [right]) => left.localeCompare(right)),
  )
}
