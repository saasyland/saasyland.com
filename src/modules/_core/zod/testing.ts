import type { ComponentProps } from "react"

import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import type { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

const isFunction = (value: unknown): boolean => typeof value === "function"

const syntaxNode = zod.object({ end: zod.number(), start: zod.number(), type: zod.string() })

const assignedValue = zod.object({ expression: zod.object({ right: syntaxNode }) })

const batch = zod.array(zod.unknown())

const calls = zod.array(zod.array(zod.string()))

const chunk = zod.tuple([zod.instanceof(Buffer)])

const columnGroup = zod.union([zod.int(), zod.string()])

const contactForm = ({ emailInvalid, nameRequired }: { readonly emailInvalid: string; readonly nameRequired: string }) =>
  zod.object({ email: zod.email({ error: emailInvalid }), name: zod.string().min(1, { error: nameRequired }) })

const contentLoader = zod.custom<(locale: string) => Promise<unknown>>((value) => typeof value === "function")

const blogLoader = zod.object({ loadBlogIndex: contentLoader })

const contentLoaders = blogLoader.extend({ loadDocsIndex: contentLoader, loadDocsPages: contentLoader })

const legalNotice = zod.object({ body: zod.string(), title: zod.string() })

const customMessages = zod.object({ "legal-notice": legalNotice })

const customerSession = zod.object({ customer_id: zod.string(), customer_portal_url: zod.url(), token: zod.string() })

const d1Statement = zod.object({ sql: zod.string() }).transform((statement) => statement.sql)

const d1Batch = zod
  .string()
  .transform((json): unknown => JSON.parse(json))
  .pipe(zod.array(d1Statement))

const docsMenu = zod.object({ pages: zod.array(zod.string()) })

const docsMeta = zod.object({ icon: zod.string().optional() })

const mdxAttribute = zod.object({ name: zod.string(), value: zod.unknown() })

const docsTable = zod.object({ attributes: zod.array(mdxAttribute), name: zod.literal("RepositoryTable") })

const docsTableName = zod.custom<ComponentProps<typeof RepositoryTable>["name"]>((name) => typeof name === "string")

const emailForm = zod.object({ email: zod.email() })

const faqEntry = zod.object({ answer: zod.string(), question: zod.string() })

const faqPost = zod.object({
  description: zod.string(),
  excerpt: zod.string().default(""),
  faq: zod.array(faqEntry),
  title: zod.string(),
})

const featureGroup = zod.enum(FEATURE.GROUP)

const featureGroupTitle = zod.object({ title: zod.string() })

const featureGroupTitles = zod.object({ groups: zod.record(featureGroup, featureGroupTitle) })

const formElement = zod.custom<HTMLFormElement>((value) => value instanceof HTMLFormElement)

const fumadocsSource = zod.object({ search: zod.object({ failedWithResults: zod.string() }) })

const groupedColumns = zod.array(zod.object({ column: zod.string(), group: columnGroup }))

const httpResponse = zod.instanceof(Response)

const impersonation = zod.object({ impersonatedBy: zod.string(), token: zod.string() })

const indexNowSubmission = zod.object({
  host: zod.string(),
  key: zod.string(),
  keyLocation: zod.string(),
  urlList: zod.array(zod.string()),
})

const journeyRun = zod.object({ cwd: zod.string(), home: zod.string(), key: zod.string(), xdg: zod.string() })

const journeyRuns = zod.tuple([journeyRun, journeyRun])

const legalNoticeMessages = zod.object({ components: zod.object({ custom: customMessages }) })

const textRecord = zod.record(zod.string(), zod.string())

const recommendedRules = zod.object({ rules: textRecord })

const lintPlugin = zod.object({ configs: zod.object({ recommended: recommendedRules }) })

const listSearch = zod.object({ page: searchParamsZodSchemas.text(), query: searchParamsZodSchemas.text() })

const pattern = zod.instanceof(RegExp)

const loadFilter = zod.object({ id: zod.array(pattern) })

const localHttpServerAddress = zod.object({ port: zod.number() })

const localizedForm = zod.object({ summary: localizedTextZodSchemas.optionalLocalizedText, title: localizedTextZodSchemas.localizedText })

const loggedEntry = zod.looseObject({ event: zod.string() })

const mdxNode = zod.object({ children: zod.array(zod.unknown()).default([]) })

const pluginHandler = zod.custom<(id: string) => string>(isFunction)

const resolveFilter = zod.object({ id: pattern })

const messagesPlugin = zod.object({
  apply: zod.literal("build"),
  applyToEnvironment: zod.custom<(environment: { readonly config: { readonly consumer: string } }) => boolean>(isFunction),
  enforce: zod.literal("pre"),
  load: zod.object({ filter: loadFilter, handler: pluginHandler }),
  name: zod.literal("saasyland:worker-locale-messages"),
  resolveId: zod.object({ filter: resolveFilter, handler: pluginHandler }),
})

const precompiledMessages = zod.object({
  config: zod.custom<() => unknown>(isFunction),
  enforce: zod.literal("pre"),
  name: zod.literal("saasyland:precompiled-messages"),
  transform: zod.object({ filter: resolveFilter, handler: zod.custom<(code: string, id: string) => string>(isFunction) }),
})

const messagesPlugins = zod.tuple([messagesPlugin, precompiledMessages])

const method = zod.custom<(...args: unknown[]) => unknown>((value) => typeof value === "function")

const routeStaticData = zod.object({ namespace: zod.string() })

const workspaceRoute = zod.object({
  options: zod.object({ staticData: routeStaticData }),
  to: zod.string().regex(/^\/(?:admin|app)(?:\/[^$]*)?$/u),
})

const nameClaims = zod.object({ name: zod.string() })

const number = zod.number()

const pageMessages = zod.object({ metadata: zod.object({ title: zod.string() }) })

const pathAlias = zod.object({ find: pattern, replacement: zod.string() })

const pathAliasConfig = zod.object({ resolve: zod.object({ alias: zod.tuple([pathAlias]) }) })

const pendingSubscriber = zod.object({ confirmationToken: zod.string() })

const port = zod.coerce.number()

const problemsAnswer = zod.object({ problems: zod.array(zod.string()) })

const programArguments = zod.tuple([zod.enum(["local", "preview"]), zod.email()])

const prototype = zod.instanceof(Object)

const record = zod.record(zod.string(), zod.unknown())

const recordInput = zod.object({ recordId: zod.string().min(1) })

const records = zod.array(zod.record(zod.string(), zod.unknown()))

const routeOptions = zod.object({ id: zod.string(), options: zod.object({ beforeLoad: zod.unknown().optional() }).optional() })

const searchCode = zod.string().length(ZOD_FIELDS.CURRENCY_CODE_LENGTH)

const searchIndexes = zod.object({ SEARCH_INDEXES: zod.record(zod.string(), zod.string()) })

const signInRequest = zod.object({ provider: zod.literal(AUTH.OAUTH.PROVIDERS.map(({ id }) => id)) })

const signUpResponse = zod.object({ token: zod.null(), user: zod.record(zod.string(), zod.unknown()) })

const signedClaim = zod.object({ expiry: zod.string(), signature: zod.string() })

const signedIn = zod.object({ session: zod.object({ token: zod.string() }) })

const specifier = zod.object({ specifier: zod.string() })

const sql = zod.union([zod.object({ statement: zod.string() }).transform(({ statement }) => statement), zod.string()])

const statementSqlMs = zod.object({ meta: zod.object({ duration: zod.number() }) }).transform(({ meta }) => meta.duration)

const sqlMs = zod.union([
  zod.array(statementSqlMs),
  statementSqlMs.transform((duration) => [duration]),
  zod.strictObject({ count: zod.number(), duration: zod.number() }).transform(({ duration }) => [duration]),
])

const startedSignIn = zod.object({ url: zod.url() })

const statementParameters = zod.array(zod.union([zod.string(), zod.number(), zod.null()]))

const structuredDataGraph = zod.object({ "@graph": zod.array(zod.unknown()) })

const structuredDataRecords = zod.object({ "@graph": zod.array(record) })

const tableNames = zod.array(zod.object({ name: zod.string() }))

const text = zod.string()

const textOrTexts = zod.union([zod.string(), zod.array(zod.string())])

const texts = zod.array(zod.string())

const token = zod.string().min(1)

const totpSetup = zod.object({ totpURI: zod.string() })

const version = zod.object({ version: zod.string() })

const webManifestIcon = zod.strictObject({ sizes: zod.string(), src: zod.string(), type: zod.string() })

const webManifest = zod.strictObject({
  background_color: zod.string(),
  display: zod.string(),
  icons: zod.array(webManifestIcon),
  name: zod.string(),
  short_name: zod.string(),
  start_url: zod.string(),
  theme_color: zod.string(),
})

const githubIdentity = zod.object({
  email: zod.email(),
  id: zod.coerce.number().int().positive(),
  name: zod.string().min(1),
  verified: zod.stringbool().default(true),
})

const googleIdentity = zod.object({
  email: zod.email(),
  name: zod.string().min(1),
  sub: zod.string().min(1),
})

const googleGrant = googleIdentity.extend({ codeChallenge: zod.string().min(1) })

export const testingZodSchemas = {
  assignedValue,
  batch,
  blogLoader,
  calls,
  chunk,
  contactForm,
  contentLoaders,
  customerSession,
  d1Batch,
  docsMenu,
  docsMeta,
  docsTable,
  docsTableName,
  emailForm,
  faqPost,
  featureGroupTitles,
  formElement,
  fumadocsSource,
  githubIdentity,
  googleGrant,
  googleIdentity,
  groupedColumns,
  httpResponse,
  impersonation,
  indexNowSubmission,
  journeyRuns,
  legalNoticeMessages,
  lintPlugin,
  listSearch,
  localHttpServerAddress,
  localizedForm,
  loggedEntry,
  mdxNode,
  messagesPlugins,
  method,
  nameClaims,
  number,
  pageMessages,
  pathAliasConfig,
  pendingSubscriber,
  port,
  problemsAnswer,
  programArguments,
  prototype,
  record,
  recordInput,
  records,
  routeOptions,
  searchCode,
  searchIndexes,
  signInRequest,
  signUpResponse,
  signedClaim,
  signedIn,
  specifier,
  sql,
  sqlMs,
  startedSignIn,
  statementParameters,
  structuredDataGraph,
  structuredDataRecords,
  tableNames,
  text,
  textOrTexts,
  textRecord,
  texts,
  token,
  totpSetup,
  version,
  webManifest,
  workspaceRoute,
}
