import {
  CACHE_CONTROL,
  CACHE_CONTROL_HEADER,
  CONTENT_TYPE,
  DEPLOYED_HOSTS,
  HTTP_METHOD,
  HTTP_STATUS,
} from "~/src/modules/_core/constants/api"
import { ORGANIZATION_LOGO, SITE_ICONS, SOCIAL_IMAGE, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"
import { IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { OAUTH_PROVIDERS, SOCIAL_SIGN_IN_PATH } from "~/src/data/auth"

import { signInPost } from "~/src/lib/deploy/oauth-checks"
import { attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

import { ROUTES } from "~/src/routes"

export interface LiveSitePost {
  readonly body: Readonly<Record<string, string>>
  readonly findProblems: (received: { readonly answer: unknown; readonly origin: string }) => readonly string[]
  readonly name: string
}

export interface LiveSiteFile {
  readonly contentType: string
  readonly name: string
  readonly reference: RegExp
}

export interface LiveSiteCheck {
  readonly cacheControl?: string
  readonly contentType: string
  readonly file?: LiveSiteFile
  readonly path: string
  readonly post?: LiveSitePost
  readonly status?: number
}

export const ENTRY_SCRIPT: LiveSiteFile = {
  contentType: CONTENT_TYPE.JAVASCRIPT,
  name: "entry script",
  reference: /<script\b(?=[^>]*\btype="module")[^>]*\bsrc="(?<path>[^"]+)"/u,
}

export const MISSING_FILE_NAME = "missing"

export const LIVE_SITE_CHECK_RETRY_DELAY_MS = 5000

export const LIVE_SITE_CHECK_RETRY_DELAYS_MS = [LIVE_SITE_CHECK_RETRY_DELAY_MS, LIVE_SITE_CHECK_RETRY_DELAY_MS]

export const LIVE_SITE_CHECK_TIMEOUT_MS = 15_000

export const LIVE_SITE_CHECKS: readonly LiveSiteCheck[] = [
  { contentType: withUtf8Charset(CONTENT_TYPE.HTML), file: ENTRY_SCRIPT, path: ROUTES.HOME },
  { contentType: CONTENT_TYPE.PLAIN_TEXT, path: ROUTES.ROBOTS_TXT },
  { contentType: CONTENT_TYPE.PLAIN_TEXT, path: ROUTES.WELL_KNOWN.SECURITY_TXT },
  { contentType: CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.INDEX },
  { contentType: CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.PAGES },
  { contentType: SOCIAL_IMAGE.TYPE, path: SOCIAL_IMAGE.SITE_PATH },
  { contentType: SOCIAL_IMAGE.TYPE, path: ORGANIZATION_LOGO.PATH },
  { contentType: SITE_ICONS.FAVICON.TYPE, path: SITE_ICONS.FAVICON.PATH },
  { contentType: SITE_ICONS.SVG.TYPE, path: SITE_ICONS.SVG.PATH },
  { contentType: SOCIAL_IMAGE.TYPE, path: SITE_ICONS.APPLE_TOUCH.PATH },
  { contentType: WEB_MANIFEST.TYPE, path: WEB_MANIFEST.PATH },
  { contentType: CONTENT_TYPE.JSON, path: ROUTES.API.INDEX },
  { contentType: CONTENT_TYPE.JSON, path: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}` },
  ...OAUTH_PROVIDERS.map((provider) => ({ contentType: CONTENT_TYPE.JSON, path: SOCIAL_SIGN_IN_PATH, post: signInPost(provider) })),
  { contentType: CONTENT_TYPE.XML, path: ROUTES.BLOG.FEED },
  { contentType: withUtf8Charset(CONTENT_TYPE.HTML), path: ROUTES.COURSES },
  { contentType: CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.COURSES },
  ...IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => ({
    cacheControl: CACHE_CONTROL.NO_STORE,
    contentType: CONTENT_TYPE.PLAIN_TEXT,
    path: `${prefix}${MISSING_FILE_NAME}`,
    status: HTTP_STATUS.NOT_FOUND,
  })),
]

type DeployedEnvironment = keyof typeof DEPLOYED_HOSTS

const describeCheck = ({ path, post }: LiveSiteCheck): string => (post ? `${path} (${post.name})` : path)

const describeRequest = ({ check, url }: { readonly check: LiveSiteCheck; readonly url: URL }): string =>
  `${check.post ? HTTP_METHOD.POST : HTTP_METHOD.GET} ${url.origin}${describeCheck(check)}`

const requestInit = ({ liveSiteCheck: { post }, url }: { readonly liveSiteCheck: LiveSiteCheck; readonly url: URL }): RequestInit => {
  const init: RequestInit = { redirect: "manual", signal: AbortSignal.timeout(LIVE_SITE_CHECK_TIMEOUT_MS) }
  if (post) {
    return {
      ...init,
      body: JSON.stringify(post.body),
      headers: { "content-type": CONTENT_TYPE.JSON, origin: url.origin },
      method: HTTP_METHOD.POST,
    }
  }

  return init
}

const UNSET = "unset"

const expectedStatus = ({ status }: LiveSiteCheck): number => status ?? HTTP_STATUS.OK

const expectedCaching = ({ cacheControl = "" }: LiveSiteCheck): string[] => [cacheControl].filter((value) => value !== "")

const describeResponse = ({
  caching,
  contentType,
  status,
}: {
  readonly caching: readonly string[]
  readonly contentType: string | null
  readonly status: number
}): string => [String(status), contentType, ...caching.map((value) => `with Cache-Control ${value}`)].filter(Boolean).join(" ")

const describeDifference = ({ check, response }: { readonly check: LiveSiteCheck; readonly response: Response }): string => {
  const caching = expectedCaching(check)
  const answeredCaching = caching.map(() => response.headers.get(CACHE_CONTROL_HEADER) ?? UNSET)
  const received = describeResponse({
    caching: answeredCaching,
    contentType: response.headers.get("content-type"),
    status: response.status,
  })

  return `answered ${received} instead of ${describeResponse({ caching, contentType: check.contentType, status: expectedStatus(check) })}`
}

const respondsAsExpected = ({ check, response }: { readonly check: LiveSiteCheck; readonly response: Response }): boolean =>
  response.status === expectedStatus(check) &&
  response.headers.get("content-type")?.startsWith(check.contentType) === true &&
  expectedCaching(check).every((value) => response.headers.get(CACHE_CONTROL_HEADER) === value)

const findFileProblems = async ({
  liveSiteFile: { contentType, name, reference },
  page,
  url,
}: {
  readonly liveSiteFile: LiveSiteFile
  readonly page: Response
  readonly url: URL
}): Promise<string[]> => {
  const path = reference.exec(await page.text())?.groups?.["path"] ?? ""
  if (path === "") {
    return [`names no ${name}`]
  }

  const file: LiveSiteCheck = { contentType, path }

  const response = await attemptAsync(() => fetch(new URL(path, url), requestInit({ liveSiteCheck: file, url })))

  if (response.ok) {
    const received = { check: file, response: response.value }

    return respondsAsExpected(received) ? [] : [`its ${name} ${path} ${describeDifference(received)}`]
  }

  return [`its ${name} ${path} did not answer: ${response.error.message}`]
}

const findAnswerProblems = async ({
  liveSiteCheck: { file, post },
  response,
  url,
}: {
  readonly liveSiteCheck: LiveSiteCheck
  readonly response: Response
  readonly url: URL
}): Promise<readonly string[]> => {
  if (post) {
    return post.findProblems({ answer: await response.json(), origin: url.origin })
  }

  return file ? findFileProblems({ liveSiteFile: file, page: response, url }) : []
}

const requestProblems = async ({ check, url }: { readonly check: LiveSiteCheck; readonly url: URL }): Promise<string[]> => {
  const request = describeRequest({ check, url })

  const response = await fetch(url, requestInit({ liveSiteCheck: check, url }))
  if (respondsAsExpected({ check, response })) {
    const problems = await findAnswerProblems({ liveSiteCheck: check, response, url })

    return problems.map((problem) => `${request}: ${problem}.`)
  }

  return [`${request} ${describeDifference({ check, response })}.`]
}

const findProblems = async ({ check, url }: { readonly check: LiveSiteCheck; readonly url: URL }): Promise<string[]> => {
  const problems = await attemptAsync(() => requestProblems({ check, url }))

  return problems.ok ? problems.value : [`${describeRequest({ check, url })} did not answer: ${problems.error.message}`]
}

const checkUntilResponse = async ({
  check,
  delays = LIVE_SITE_CHECK_RETRY_DELAYS_MS,
  url,
}: {
  readonly check: LiveSiteCheck
  readonly delays?: readonly number[]
  readonly url: URL
}): Promise<string[]> => {
  const problems = await findProblems({ check, url })
  if (problems.length === 0 || delays.length === 0) {
    return problems
  }

  const [delay = 0, ...laterDelays] = delays
  await wait(delay)

  return checkUntilResponse({ check, delays: laterDelays, url })
}

export const verifyDeployment = async ({
  checks = LIVE_SITE_CHECKS,
  environment,
}: {
  readonly checks?: readonly LiveSiteCheck[]
  readonly environment: DeployedEnvironment
}): Promise<string> => {
  const origin = `https://${DEPLOYED_HOSTS[environment]}`
  const problems = await Promise.all(checks.map((check) => checkUntilResponse({ check, url: new URL(check.path, origin) })))
  const failures = problems.flat().join("\n")

  if (failures !== "") {
    throw new Error(`The ${environment} Worker at ${origin} is deployed but does not answer as expected:\n${failures}`)
  }

  return `The ${environment} Worker at ${origin} answered ${checks.map((check) => describeCheck(check)).join(", ")} as expected.`
}
