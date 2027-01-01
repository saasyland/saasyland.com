import { API_BASE_PATH, API_ENDPOINT, API_ERROR_STATUS, API_HEADER, API_LIMIT, RATE_LIMIT } from "@saasyland/stack/api"
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs"
import { posix } from "node:path"
import type { UserConfig } from "vite-plus"

import { bucketName, databaseName, readWorker, resourceIds } from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { CLI } from "~/src/modules/_core/constants/cli"
import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { FORMS_OF_ADDRESS } from "~/src/modules/_core/constants/forms-of-address"
import { GERMAN_GLOSSARY } from "~/src/modules/_core/constants/german-glossary"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import { PERFORMANCE } from "~/src/modules/_core/constants/performance"
import { PLAYWRIGHT_IMAGE } from "~/src/modules/_core/constants/playwright-image"
import { POLISH_GLOSSARY } from "~/src/modules/_core/constants/polish-glossary"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import { TIME } from "~/src/modules/_core/constants/time"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { Translations } from "~/src/modules/_core/types/translations"
import { currencyCodes } from "~/src/modules/_core/utils/currency"
import { buildZodSchemas } from "~/src/modules/_core/zod/build"
import { COURSE } from "~/src/modules/course/course.constants"
import { LICENSE } from "~/src/modules/license/license.constants"
import { USER } from "~/src/modules/user/user.constants"

import { testLabel } from "~/src/lib/checks/flow-inventory"
import { countWords } from "~/src/lib/checks/word-count"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readMinimumReleaseAge } from "~/src/lib/dependencies/packages"
import { playwrightImage } from "~/src/lib/dependencies/playwright-image"
import { readSkillsLock } from "~/src/lib/dependencies/skills-lock"
import { readJson } from "~/src/lib/programs/read-json"
import { neverTermText, polishGlossary } from "~/src/lib/translations/glossary-terms"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { FLOWS } from "~/e2e/data/flow-list"
import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import { TEST_COURSE_LICENSE, TEST_LICENSE, TEST_LICENSED_ACCOUNT } from "~/e2e/data/licenses"
import { FOOTER_PHONE_WIDTHS, MENU_WINDOW_WIDTH, TEXT_LAYOUT_VIEWPORTS } from "~/e2e/data/viewports"
import { VISUAL_LOCALES, VISUAL_MAX_DIFF_PIXEL_RATIO, VISUAL_VIEWPORTS } from "~/e2e/data/visual"
import type { E2e } from "~/e2e/e2e.types"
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
const COVERAGE_SUMMARY_FILE = "coverage-summary.json"
const JOURNEY_SPEC = "journey.spec.ts"
const GLOBAL_STYLESHEET = "src/presentation/styles/globals.css"
const PIXELS_PER_REM = 16
const PERCENT = 100
const VISUAL_SCREENSHOTS = "e2e/specs/__screenshots__/**/*.png"
const MODULES_PATH = "src/modules"
const SERVER_FUNCTION_SOURCES = ["src/lib/*/*.ts", "src/integrations/*/*.ts"]
const SERVER_FUNCTION = "createServerFn"
const BROWSER_CLIENT = "authClient."
const EXPORTED_SERVER_FUNCTION = /export const (?<name>\w+) = createServerFn\(/gu
const HANDLER_CALL = ".handler("

const BUN_PACKAGE_MANAGER = /^bun@(?<version>\S+)$/u
const WORKFLOW_CRON = /cron:\s*"(?<schedule>[^"]+)"/u
const SHARD_MATRIX = /^ +shard: \[(?<shards>[\d, ]+)\]$/mu
const AGENTS_RULES_SECTION = new RegExp(String.raw`^${AGENT_FILES.AGENTS.RULES_HEADING}\n(?<rules>[\s\S]*?)\n## `, "mu")
const NUMBERED_ITEM = /^\d+\. /gmu
const BASE_RADIUS = /--radius:\s*(?<rem>[\d.]+)rem;/u
const RADIUS_STEP = /--radius-(?<step>sm|md|lg):\s*(?:calc\(var\(--radius\) \* (?<factor>[\d.]+)\)|var\(--radius\));/gu
const TABLE_DECLARATION = /sqliteTable\(\s*"(?<table>\w+)"/gu
const SESSION_CHECK = /\bauthorized\(\{[^)]*\}\)|\bsignedIn\b/u
const PERMISSION_ENTRY = /(?<!\w)(?<resource>\w+): \[(?<actions>[^\]]*)\]/gu
const QUOTED_ACTION = /"(?<action>[\w-]+)"/gu
const SMALL_TEXT = /--text-(?<token>body-sm|spec|label):\s*(?<rem>[\d.]+)rem;/gu

const SCRIPT_STEP_SEPARATOR = " && "
const BUN_RUN_PREFIX = /^bun run /u
const countFiles = (pattern: string): number => globSync(pattern).length

const versionOf = (packageName: string): string =>
  readJson({ path: `node_modules/${packageName}/package.json`, schema: buildZodSchemas.version }).version

const majorVersionOf = (packageName: string): number => {
  const [major] = versionOf(packageName).split(".")

  return Number(major)
}

const readCliNodeEngine = (): string =>
  readJson({ path: `node_modules/${CLI.CONTRACT_PACKAGE}/package.json`, schema: buildZodSchemas.engines }).engines.node

export const readCheckSteps = (): readonly string[] =>
  readJson({ path: "package.json", schema: buildZodSchemas.checkScript })
    .scripts.check.split(SCRIPT_STEP_SEPARATOR)
    .map((step) => step.replace(BUN_RUN_PREFIX, ""))

const readBunVersion = (): string => {
  const { packageManager } = readJson({ path: "package.json", schema: buildZodSchemas.rootPackage })

  return buildZodSchemas.version.parse(BUN_PACKAGE_MANAGER.exec(packageManager)?.groups).version
}

const readSchedule = (path: string): string => {
  const workflow = readFileSync(path, "utf8")

  return buildZodSchemas.scheduleMatch.parse(WORKFLOW_CRON.exec(workflow)?.groups).schedule
}

const readShards = (path: string): number => {
  const workflow = readFileSync(path, "utf8")

  return buildZodSchemas.shardsMatch.parse(SHARD_MATRIX.exec(workflow)?.groups).shards.split(",").length
}

const readAgentsFile = () => {
  const source = readFileSync(AGENT_FILES.AGENTS.FILE, "utf8")
  const { rules } = buildZodSchemas.agentsRules.parse(AGENTS_RULES_SECTION.exec(source)?.groups)

  return {
    agentsFileBytes: Buffer.byteLength(source),
    agentsFileLines: source.trimEnd().split("\n").length,
    agentsFileMaxWords: AGENT_FILES.AGENTS.MAX_WORDS,
    agentsFileRules: [...rules.matchAll(NUMBERED_ITEM)].length,
    agentsFileWords: countWords(source),
  }
}

const readRadiusScale = () => {
  const stylesheet = readFileSync(GLOBAL_STYLESHEET, "utf8")
  const base = buildZodSchemas.baseRadius.parse(BASE_RADIUS.exec(stylesheet)?.groups).rem * PIXELS_PER_REM
  const steps = [...stylesheet.matchAll(RADIUS_STEP)].map((match) => buildZodSchemas.radiusStep.parse(match.groups))

  return buildZodSchemas.radiusScale.parse(Object.fromEntries(steps.map(({ factor, step }) => [step, base * factor])))
}

const readSmallText = () => {
  const stylesheet = readFileSync(GLOBAL_STYLESHEET, "utf8")

  return buildZodSchemas.smallText.parse(
    Object.fromEntries(
      [...stylesheet.matchAll(SMALL_TEXT)].map((match) => [match.groups?.["token"], Number(match.groups?.["rem"]) * PIXELS_PER_REM]),
    ),
  )
}

const SERVED_API_ENDPOINTS = LICENSE.API.ENDPOINTS.map((name) => API_ENDPOINT[name])

const WORKER_MODES = Object.values(ENVIRONMENT.NAME)

export const collectCliApiTables = () => ({
  bundleBuckets: WORKER_MODES.map((mode) => [mode, bucketName({ binding: LICENSE.BUNDLE.BINDING, mode })] as const),
  endpoints: SERVED_API_ENDPOINTS.map(
    ({ errors, method, route, statuses }) => [`${method} ${API_BASE_PATH}${route}`, statuses.map(String), [...errors]] as const,
  ),
  errors: [...new Set(SERVED_API_ENDPOINTS.flatMap(({ errors }) => errors))].map((code) => [code, API_ERROR_STATUS[code]] as const),
})

const WORKER_VARIABLE_TYPES = new Set<string>([WORKERS.BINDING_TYPE.SECRET, WORKERS.BINDING_TYPE.TEXT])

export const collectWorkerTables = ({
  read = readWorker,
  readResources = resourceIds,
}: {
  readonly read?: (mode: string) => { readonly env: Readonly<Record<string, { readonly type: string }>> }
  readonly readResources?: typeof resourceIds
} = {}) => {
  const variables = WORKER_MODES.flatMap((mode) =>
    Object.entries(read(mode).env).flatMap(([name, { type }]) => (WORKER_VARIABLE_TYPES.has(type) ? [{ mode, name, type }] : [])),
  )
  const resourcesIn = (mode: string): Map<string, string> =>
    new Map(readResources(mode).map(({ binding, resource }) => [binding, resource]))
  const development = resourcesIn(ENVIRONMENT.NAME.DEVELOPMENT)
  const test = resourcesIn(ENVIRONMENT.NAME.TEST)
  const preview = resourcesIn(ENVIRONMENT.NAME.PREVIEW)
  const production = resourcesIn(ENVIRONMENT.NAME.PRODUCTION)

  return {
    bindings: [...development]
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([name, resource]) => [name, resource, test.get(name) ?? "", preview.get(name) ?? "", production.get(name) ?? ""] as const),
    variables: [...Map.groupBy(variables, ({ name }) => name)]
      .flatMap(([name, sharing]) => sharing.slice(0, 1).map(({ type }) => [name, type, sharing.map(({ mode }) => mode)] as const))
      .toSorted(([left], [right]) => left.localeCompare(right)),
  }
}

export const collectSeededAccounts = () => [
  ...TEST_ACCOUNTS.map(({ email, role }) => [email, role, []] as const),
  [TEST_LICENSED_ACCOUNT.email, TEST_LICENSED_ACCOUNT.role, [TEST_LICENSE.tier]] as const,
  [TEST_COURSE_LICENSE.user.email, TEST_COURSE_LICENSE.user.role, [TEST_COURSE_LICENSE.tier]] as const,
]

export const collectSonarStandIns = () =>
  Object.entries(SONARQUBE.STAND_INS).map(([rule, standIns]) => [`${SONARQUBE.PLUGIN}/${rule}`, standIns] as const)

const flowsWith = (status: E2e["flow"]["status"]): number => FLOWS.filter((flow) => flow.status === status).length

const FLOW_FEATURES = Object.values(FLOW_FEATURE)

const coveredRow = (flow: E2e["flow"]) => {
  if (flow.status === FLOW_STATUS.COVERED) {
    return [[flow.id, flow.feature, flow.outcome, flow.tests.map((test) => testLabel(test))] as const]
  }

  return []
}

const missingRow = (flow: E2e["flow"]) => {
  if (flow.status === FLOW_STATUS.MISSING) {
    const { journeySteps = [], tests = [] } = flow
    const partial = tests.map((test) => testLabel(test))
    const performed = journeySteps.map((step) => `${JOURNEY_SPEC}${PLAYWRIGHT.TITLE_SEPARATOR}${step}`)

    return [[flow.id, flow.feature, flow.outcome, flow.reason, [...partial, ...performed]] as const]
  }

  return []
}

const toBuildRow = (flow: E2e["flow"]) => {
  if (flow.status === FLOW_STATUS.TO_BUILD) {
    return [[flow.id, flow.feature, flow.outcome, flow.reason] as const]
  }

  return []
}

export const collectFlowTables = (flows: readonly E2e["flow"][] = FLOWS) => {
  const flowsByFeature = Map.groupBy(flows, ({ feature }) => feature)
  const sorted = FLOW_FEATURES.flatMap((feature) => flowsByFeature.get(feature) ?? [])

  return {
    covered: sorted.flatMap((flow) => coveredRow(flow)),
    features: FLOW_FEATURES.map((feature) => {
      const ofFeature = flowsByFeature.get(feature) ?? []
      const ofStatus = Map.groupBy(ofFeature, ({ status }) => status)
      const count = (status: E2e["flow"]["status"]): number => ofStatus.get(status)?.length ?? 0

      return [feature, ofFeature.length, count(FLOW_STATUS.COVERED), count(FLOW_STATUS.MISSING), count(FLOW_STATUS.TO_BUILD)] as const
    }),
    missing: sorted.flatMap((flow) => missingRow(flow)),
    toBuild: sorted.flatMap((flow) => toBuildRow(flow)),
  }
}

interface UseCase {
  readonly callsBetterAuth: boolean
  readonly checks: readonly string[]
  readonly module: string
  readonly name: string
  readonly serverFunction: boolean
}

const readUseCase = ({ module, path }: { readonly module: string; readonly path: string }): UseCase => {
  const source = readFileSync(path, "utf8")

  return {
    callsBetterAuth: source.includes(BROWSER_CLIENT),
    checks: [...(SESSION_CHECK.exec(source) ?? [])],
    module,
    name: posix.basename(path, ".ts"),
    serverFunction: source.includes(SERVER_FUNCTION),
  }
}

const readServerFunctions = (path: string): UseCase[] => {
  const source = readFileSync(path, "utf8")

  return [...source.matchAll(EXPORTED_SERVER_FUNCTION)].map(({ groups, index }) => ({
    callsBetterAuth: false,
    checks: [...(SESSION_CHECK.exec(source.slice(index, source.indexOf(HANDLER_CALL, index))) ?? [])],
    module: posix.dirname(path),
    name: buildZodSchemas.nameMatch.parse(groups).name,
    serverFunction: true,
  }))
}

const permissionsOf = (check: string): string[] =>
  [...check.matchAll(PERMISSION_ENTRY)].flatMap(({ groups }) => {
    const { actions, resource } = buildZodSchemas.permissionEntry.parse(groups)

    return [...actions.matchAll(QUOTED_ACTION)].map((action) => `${resource}.${buildZodSchemas.quotedAction.parse(action.groups).action}`)
  })

export const collectModuleTables = ({
  root = MODULES_PATH,
  serverFunctionSources = SERVER_FUNCTION_SOURCES,
}: { readonly root?: string; readonly serverFunctionSources?: readonly string[] } = {}) => {
  const modules = readdirSync(root)
    .filter((module) => existsSync(posix.join(root, module, `${module}.schema.ts`)))
    .toSorted(codeUnitOrder)
  const useCases = modules.flatMap((module) =>
    globSync(posix.join(root, module, "use-cases", "*.ts"))
      .toSorted(codeUnitOrder)
      .map((path) => readUseCase({ module, path })),
  )
  const serverFunctions = globSync([...serverFunctionSources])
    .toSorted(codeUnitOrder)
    .flatMap((path) => readServerFunctions(path))
  const callable = [...useCases, ...serverFunctions]
  const useCasesByModule = Map.groupBy(useCases, ({ module }) => module)
  const checked = callable.flatMap(({ checks, name }) => checks.map((check) => ({ check, name })))
  const useCasesByCheck = [...Map.groupBy(checked, ({ check }) => check)].toSorted(([first], [second]) => codeUnitOrder(first, second))

  return {
    betterAuthUseCases: useCases.filter(({ callsBetterAuth }) => callsBetterAuth).map(({ name }) => name),
    checkedPermissions: [...new Set(useCasesByCheck.flatMap(([check]) => permissionsOf(check)))].toSorted(codeUnitOrder),
    modules: modules.map(
      (module) =>
        [
          module,
          [...readFileSync(posix.join(root, module, `${module}.schema.ts`), "utf8").matchAll(TABLE_DECLARATION)].map(
            ({ groups }) => buildZodSchemas.tableMatch.parse(groups).table,
          ),
          (useCasesByModule.get(module) ?? []).map(({ name }) => name),
        ] as const,
    ),
    permissions: useCasesByCheck.map(([check, protectedUseCases]) => [check, protectedUseCases.map(({ name }) => name)] as const),
    plainUseCases: useCases.filter(({ callsBetterAuth, serverFunction }) => !callsBetterAuth && !serverFunction).map(({ name }) => name),
    publicUseCases: callable.filter((useCase) => useCase.serverFunction && useCase.checks.length === 0).map(({ name }) => name),
    serverFunctions: serverFunctions.map(({ name }) => name),
  }
}

export const readPublishedCourses = (path: string): number => readJson({ path, schema: buildZodSchemas.curriculum }).courses.length

export const collectRepositoryFacts = (config: UserConfig) => {
  const { fmt, lint, test } = buildZodSchemas.config.parse(config)
  const timedProject = buildZodSchemas.timedProject.parse(test.projects.find((project) => "testTimeout" in project.test))
  const e2eSpecsPath = posix.join(PLAYWRIGHT_CONFIG_DIRECTORY, buildZodSchemas.playwright.parse(playwrightConfig).testDir)
  const [, maxLines] = lint.rules["max-lines"]
  const [, maxLinesPerFunction] = lint.rules["max-lines-per-function"]
  const [, maxStatements] = lint.rules["max-statements"]
  const radius = readRadiusScale()
  const smallText = readSmallText()

  return (browserTests: readonly E2e["browserTest"][]) => ({
    ...readAgentsFile(),
    assetCacheDays: HTTP.CACHE_SECONDS.IMMUTABLE / TIME.SECONDS_PER_DAY,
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
    currencies: currencyCodes().length,
    databaseDevelopment: databaseName(ENVIRONMENT.NAME.DEVELOPMENT),
    databasePreview: databaseName(ENVIRONMENT.NAME.PREVIEW),
    databaseProduction: databaseName(ENVIRONMENT.NAME.PRODUCTION),
    databaseTest: databaseName(ENVIRONMENT.NAME.TEST),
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
    integrationTestTimeoutSeconds: timedProject.test.testTimeout / TIME.MILLISECONDS_PER_SECOND,
    journeySchedule: readSchedule(JOURNEY_WORKFLOW),
    linkCommentWords: CHECKS.COMMENTS.LINK_WORDS,
    localAdminEmail: USER.LOCAL_ADMIN.EMAIL,
    localAdminPassword: USER.LOCAL_ADMIN.DEFAULT_PASSWORD,
    maxLines: maxLines.max,
    maxLinesPerFunction: maxLinesPerFunction.max,
    maxStatements: maxStatements.max,
    messagesPath: MESSAGES_PATH,
    minimumReleaseAgeDays: readMinimumReleaseAge(".") / TIME.SECONDS_PER_DAY,
    nodeVersion: readFileSync(".nvmrc", "utf8").trim(),
    pageHtmlMaxKilobytes: PERFORMANCE.PAGE.HTML_MAX_KILOBYTES,
    playwrightCiRetries: CI_RETRIES,
    playwrightCiWorkers: CI_WORKERS,
    playwrightImage: playwrightImage({ distribution: PLAYWRIGHT_IMAGE.DISTRIBUTION.E2E, version: versionOf("@playwright/test") }),
    playwrightLocalRetries: DEV_RETRIES,
    playwrightLocalWorkers: LOCAL_WORKERS,
    printWidth: fmt.printWidth,
    publishedCourses: readPublishedCourses(COURSE.CURRICULUM_FILE),
    radiusLgPixels: radius.lg,
    radiusMdPixels: radius.md,
    radiusSmPixels: radius.sm,
    reactMajor: majorVersionOf("react"),
    skillDescriptionBudget: SKILLS.DESCRIPTION_BUDGET,
    skillDescriptionMaxLength: AGENT_FILES.SKILL.DESCRIPTION_MAX_LENGTH,
    skillMaxLines: AGENT_FILES.SKILL.MAX_LINES,
    sonarLintedRules: SONARQUBE.RULES.length,
    sonarStandIns: Object.keys(SONARQUBE.STAND_INS).length,
    sonarUncoveredRules: Object.values(SONARQUBE.STAND_INS).filter((standIns) => standIns.length === 0).length,
    tabWidth: fmt.tabWidth,
    tanstackTableMajor: majorVersionOf("@tanstack/react-table"),
    testFiles: countFiles("src/**/*.{test,spec}.{ts,tsx}"),
    testPassword: TEST_PASSWORD,
    textBodySmallPixels: smallText["body-sm"],
    textLabelPixels: smallText.label,
    textSpecPixels: smallText.spec,
    timezones: TIMEZONES.length,
    uiComponents: countFiles("src/presentation/components/shadcn/*.tsx"),
    updatesIssueTitle: DEPENDENCIES.UPDATES.ISSUE_TITLE,
    updatesSchedule: readSchedule(UPDATES_WORKFLOW),
    visualBrowserImage: playwrightImage({ distribution: PLAYWRIGHT_IMAGE.DISTRIBUTION.VISUAL, version: versionOf("@playwright/test") }),
    visualMaxDiffPercent: VISUAL_MAX_DIFF_PIXEL_RATIO * PERCENT,
    visualScreenshots: countFiles(VISUAL_SCREENSHOTS),
    vitestShards: readShards(CI_WORKFLOW),
    workerMaxFiles: PERFORMANCE.WORKER.MAX_FILES,
    workerMaxMebibytes: PERFORMANCE.WORKER.MAX_MEBIBYTES,
  })
}

export const collectCoverageScope = (config: UserConfig) => {
  const { test } = buildZodSchemas.config.parse(config)

  return {
    exclude: test.coverage.exclude,
    include: test.coverage.include,
    projects: test.projects.map((project) => project.test.name),
  }
}

export const collectToolingTables = () => ({
  controlElements: TRANSLATIONS.CONTROL_ELEMENTS,
  formsOfAddress: FORMS_OF_ADDRESS,
  headingElements: TRANSLATIONS.HEADING_ELEMENTS,
  headingStyles: TRANSLATIONS.HEADING_STYLES,
  labelStyle: TRANSLATIONS.LABEL_STYLE,
  liveSiteCheckPaths: [
    ...new Set(LIVE_SITE_CHECKS.filter(({ status = HTTP.STATUS.OK }) => status === HTTP.STATUS.OK).map(({ path }) => path)),
  ],
  liveSiteCheckRetries: LIVE_SITE.RETRY_DELAYS_MS.length,
  liveSiteCheckRetrySeconds: LIVE_SITE.RETRY_DELAY_MS / TIME.MILLISECONDS_PER_SECOND,
  liveSiteMissingFilePaths: LIVE_SITE_CHECKS.filter(({ status }) => status === HTTP.STATUS.NOT_FOUND).map(({ path }) => path),
  noBreakSpaces: TRANSLATIONS.NO_BREAK_SPACES,
  secretPlaceholderBrackets: DEPLOY_SECRETS.PLACEHOLDER.BRACKETS,
  secretPlaceholderWords: DEPLOY_SECRETS.PLACEHOLDER.WORDS,
  sentenceEndings: [...new Set(Object.values(TRANSLATIONS.SENTENCE_ENDINGS))].map((endings) => ({
    endings,
    locales: Object.entries(TRANSLATIONS.SENTENCE_ENDINGS).flatMap(([locale, localeEndings]) =>
      localeEndings === endings ? [locale] : [],
    ),
  })),
  skillSources: Object.entries(SKILLS.SOURCES).map(([source, { packages }]) => [source, packages] as const),
  systemDirectories: PROGRAMS.DIRECTORIES,
  valueElement: TRANSLATIONS.VALUE_ELEMENT,
  versionConnectors: TRANSLATIONS.VERSION_CONNECTORS,
})

export const collectTestViewports = () => ({
  footerPhoneWidths: FOOTER_PHONE_WIDTHS.map(String),
  menuWindowWidth: String(MENU_WINDOW_WIDTH),
  textLayoutWidths: TEXT_LAYOUT_VIEWPORTS.map(({ width }) => String(width)),
  visualLocales: [...VISUAL_LOCALES],
  visualWidths: Object.values(VISUAL_VIEWPORTS).map(({ width }) => String(width)),
})

const glossaryTable = (rows: Translations["glossary"]["rows"]) =>
  rows.map(([meaning, preferred, never]) => [meaning, preferred, never.map((term) => neverTermText(term))] as const)

export const collectGlossaryTables = () => ({
  glossaryTables: {
    germanNames: glossaryTable(GERMAN_GLOSSARY.NAMES),
    germanPhrases: glossaryTable(GERMAN_GLOSSARY.PHRASES),
    germanTerms: glossaryTable(GERMAN_GLOSSARY.TERMS),
    polishNames: glossaryTable(POLISH_GLOSSARY.NAMES),
    polishPhrases: glossaryTable(POLISH_GLOSSARY.PHRASES),
    polishTerms: glossaryTable(POLISH_GLOSSARY.TERMS),
  },
  polishContextTerms: polishGlossary.contextTerms,
})

export const collectSkillFiles = (root: string): Readonly<Record<string, string>> => {
  const locked = readSkillsLock(root)

  return Object.fromEntries(
    globSync(`${AGENT_FILES.AGENTS.SKILLS}/*/${AGENT_FILES.SKILL.FILE}`, { cwd: root })
      .map((path) => [posix.basename(posix.dirname(path)), path] as const)
      .filter(([name]) => !Object.hasOwn(locked, name))
      .map(([name, path]) => [name, readFileSync(posix.join(root, path), "utf8")] as const)
      .toSorted(([left], [right]) => left.localeCompare(right)),
  )
}
