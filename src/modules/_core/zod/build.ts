import * as zod from "zod"

import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

const COVERAGE_SUMMARY_REPORTER = "json-summary"

const agentsRules = zod.object({ rules: zod.string() })

const alternate = zod.object({ href: zod.url(), hreflang: zod.string() })

const unescape = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&")

const attribute = zod.object({ name: zod.string().toLowerCase(), value: zod.string().transform(unescape) })

const baseRadius = zod.object({ rem: zod.coerce.number() })

const checkScript = zod.object({ scripts: zod.object({ check: zod.string() }) })

const maxRule = zod.tuple([zod.string(), zod.object({ max: zod.number() })])

const rules = zod.object({ "max-lines": maxRule, "max-lines-per-function": maxRule, "max-statements": maxRule })

const thresholds = zod
  .object({ branches: zod.number(), functions: zod.number(), lines: zod.number(), statements: zod.number() })
  .refine(
    ({ branches, functions, lines, statements }) => [branches, functions, statements].every((threshold) => threshold === lines),
    "The docs state one coverage threshold for all four metrics",
  )

const coverage = zod
  .object({ reporter: zod.array(zod.string()), reportsDirectory: zod.string(), thresholds })
  .refine(({ reporter }) => reporter.includes(COVERAGE_SUMMARY_REPORTER), "The landing page cites the coverage summary report")

const coverageScope = zod.object({ exclude: zod.array(zod.string()), include: zod.array(zod.string()) })

const test = zod.object({ coverage: coverage.and(coverageScope), projects: zod.array(zod.unknown()) })

const config = zod.object({
  fmt: zod.object({ printWidth: zod.number(), tabWidth: zod.number() }),
  lint: zod.object({ rules }),
  test,
})

const contentPage = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })

const curriculum = zod.object({ courses: zod.array(zod.unknown()) })

const directoryArgument = zod.tuple([zod.string().min(1)])

const docsPage = zod.object({ pathname: zod.string() })

const docsPages = zod.object({ default: zod.record(zod.string(), docsPage) })

const engines = zod.object({ engines: zod.object({ node: zod.string() }) })

const environment = zod.enum([ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION, ENVIRONMENT.NAME.TEST])

const nameMatch = zod.object({ name: zod.string() })

const namedProject = zod.object({ test: zod.object({ name: zod.string() }) })

const oneFile = (error: string) => zod.tuple([zod.string()], { error })

const version = zod.object({ version: zod.string() })

const pageHead = zod.object({
  alternates: zod.array(alternate),
  author: zod.string().optional(),
  canonical: zod.url(),
  description: zod.string().optional(),
  documentTitle: zod.string().transform(unescape),
  image: zod.url(),
  lang: zod.enum(I18N.SUPPORTED_LOCALES),
  modified: zod.iso.datetime().optional(),
  published: zod.iso.datetime().optional(),
  robots: zod.string().optional(),
  section: zod.string().optional(),
  tags: zod.array(zod.string()),
  title: zod.string(),
})

const permissionEntry = zod.object({ actions: zod.string(), resource: zod.string() })

const playwright = zod.object({ testDir: zod.string() })

const projectWithTimeout = zod.object({ test: zod.object({ testTimeout: zod.number() }) })

const publication = zod.object({ published: zod.boolean().default(true) })

const quotedAction = zod.object({ action: zod.string() })

const radiusScale = zod.object({ lg: zod.number(), md: zod.number(), sm: zod.number() })

const radiusStep = zod.object({ factor: zod.coerce.number().default(1), step: zod.enum(["sm", "md", "lg"]) })

const rootPackage = zod.object({ packageManager: zod.string() })

const scheduleMatch = zod.object({ schedule: zod.string() })

const secret = zod.string().transform((value) => ({ type: WORKERS.BINDING_TYPE.TEXT, value }))

const secrets = (names: readonly string[]) => zod.object(Object.fromEntries(names.map((name) => [name, secret])))

const shardsMatch = zod.object({ shards: zod.string() })

const smallText = zod.object({ "body-sm": zod.number(), label: zod.number(), spec: zod.number() })

const tableMatch = zod.object({ table: zod.string() })

const tag = zod.object({ attributes: zod.string(), tag: zod.string().toLowerCase() })

const timeouts = zod
  .object({ hookTimeout: zod.number(), testTimeout: zod.number() })
  .refine(({ hookTimeout, testTimeout }) => hookTimeout === testTimeout, "The docs state one timeout for integration tests and hooks")

const timedProject = zod.object({ test: timeouts })

const title = zod.object({ title: zod.string() })

const workerManifest = zod.object({ mainModule: zod.string() })

export const buildZodSchemas = {
  agentsRules,
  attribute,
  baseRadius,
  checkScript,
  config,
  contentPage,
  curriculum,
  directoryArgument,
  docsPages,
  engines,
  environment,
  nameMatch,
  namedProject,
  oneFile,
  pageHead,
  permissionEntry,
  playwright,
  projectWithTimeout,
  publication,
  quotedAction,
  radiusScale,
  radiusStep,
  rootPackage,
  scheduleMatch,
  secrets,
  shardsMatch,
  smallText,
  tableMatch,
  tag,
  timedProject,
  title,
  version,
  workerManifest,
}
