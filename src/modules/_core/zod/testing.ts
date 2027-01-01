import type { ComponentProps } from "react"

import type { createServerFn } from "@tanstack/react-start"
import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { jsonZodSchemas } from "~/src/modules/_core/zod/json"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import type { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

const functionOf = <TFunction>() => zod.custom<TFunction>((value) => typeof value === "function")

const syntaxNode = zod.object({ end: zod.number(), start: zod.number(), type: zod.string() })

const assignedValue = zod.object({ expression: zod.object({ right: syntaxNode }) })

const calls = zod.array(zod.array(zod.string()))

const compiledHandler =
  functionOf<
    (
      extracted: ReturnType<ReturnType<typeof createServerFn>["handler"]>["__executeServer"],
      run: object,
    ) => ReturnType<ReturnType<typeof createServerFn>["handler"]>
  >()

const chunk = zod.tuple([zod.instanceof(Buffer)])

const columnGroup = zod.union([zod.int(), zod.string()])

const contactForm = ({ emailInvalid, nameRequired }: { readonly emailInvalid: string; readonly nameRequired: string }) =>
  zod.object({ email: zod.email({ error: emailInvalid }), name: zod.string().min(1, { error: nameRequired }) })

const contentLoader = functionOf<(locale: string) => Promise<object>>()

const blogLoader = zod.object({ loadBlogIndex: contentLoader })

const contentLoaders = blogLoader.extend({ loadDocsIndex: contentLoader, loadDocsPages: contentLoader })

const legalNotice = zod.object({ body: zod.string(), title: zod.string() })

const customMessages = zod.object({ "legal-notice": legalNotice })

const customerSession = zod.object({ customer_id: zod.string(), customer_portal_url: zod.url(), token: zod.string() })

const d1Statement = zod.object({ sql: zod.string() }).transform((statement) => statement.sql)

const d1Batch = jsonZodSchemas.text().pipe(zod.array(d1Statement))

const docsMenu = zod.object({ pages: zod.array(zod.string()) })

const docsMeta = zod.object({ icon: zod.string().optional() })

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

const pluginHandler = functionOf<(id: string) => string>()

const resolveFilter = zod.object({ id: pattern })

const messagesPlugin = zod.object({
  apply: zod.literal("build"),
  applyToEnvironment: functionOf<(environment: { readonly config: { readonly consumer: string } }) => boolean>(),
  enforce: zod.literal("pre"),
  load: zod.object({ filter: loadFilter, handler: pluginHandler }),
  name: zod.literal("saasyland:worker-locale-messages"),
  resolveId: zod.object({ filter: resolveFilter, handler: pluginHandler }),
})

const precompiledMessages = zod.object({
  config: functionOf<() => object>(),
  enforce: zod.literal("pre"),
  name: zod.literal("saasyland:precompiled-messages"),
  transform: zod.object({ filter: resolveFilter, handler: functionOf<(code: string, id: string) => string>() }),
})

const messagesPlugins = zod.tuple([messagesPlugin, precompiledMessages])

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

const record = zod.record(zod.string(), zod.json())

const jsonText = jsonZodSchemas.text().pipe(zod.json())

const recordInput = zod.object({ recordId: zod.string().min(1) })

const records = zod.array(record)

const response = zod.instanceof(Response)

const pagePermission = zod.object({ permission: zod.object({}).optional() })

const routeOptions = zod.object({
  id: zod.string(),
  options: zod.object({ staticData: pagePermission.optional() }).optional(),
})

const searchCode = zod.string().length(ZOD_FIELDS.CURRENCY_CODE_LENGTH)

const searchIndexes = zod.object({ SEARCH_INDEXES: zod.record(zod.string(), zod.string()) })

const signInRequest = zod.object({ provider: zod.literal(AUTH.OAUTH.PROVIDERS.map(({ id }) => id)) })

const signUpResponse = zod.object({ token: zod.null(), user: record })

const signedClaim = zod.object({ expiry: zod.string(), signature: zod.string() })

const signedIn = zod.object({ session: zod.object({ token: zod.string() }) })

const specifier = zod.object({ specifier: zod.string() })

const startedSignIn = zod.object({ url: zod.url() })

const statementParameters = zod.array(zod.union([zod.string(), zod.number(), zod.null()]))

const structuredDataGraph = zod.object({ "@graph": zod.array(record) })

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
  blogLoader,
  calls,
  chunk,
  compiledHandler,
  contactForm,
  contentLoaders,
  customerSession,
  d1Batch,
  docsMenu,
  docsMeta,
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
  jsonText,
  legalNoticeMessages,
  lintPlugin,
  listSearch,
  localHttpServerAddress,
  localizedForm,
  loggedEntry,
  messagesPlugins,
  nameClaims,
  number,
  pageMessages,
  pathAliasConfig,
  pendingSubscriber,
  port,
  problemsAnswer,
  programArguments,
  record,
  recordInput,
  records,
  response,
  routeOptions,
  searchCode,
  searchIndexes,
  signInRequest,
  signUpResponse,
  signedClaim,
  signedIn,
  specifier,
  startedSignIn,
  statementParameters,
  structuredDataGraph,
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
