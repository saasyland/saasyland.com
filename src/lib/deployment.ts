import { DEPLOYED_HOSTS, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { OAUTH_PROVIDERS, SOCIAL_SIGN_IN_PATH } from "~/src/data/auth"
import { IMMUTABLE_FILE_PATH_PREFIXES, MISSING_FILE_CACHE_CONTROL } from "~/src/data/static-files"

import { signInPost } from "~/src/lib/auth"
import { ORGANIZATION_LOGO, SITE_ICONS, SOCIAL_IMAGE, WEB_MANIFEST } from "~/src/lib/seo"

import { ROUTES } from "~/src/routes"

export const CONTENT_TYPE = {
  HTML: "text/html",
  JAVASCRIPT: "text/javascript",
  JSON: "application/json",
  PLAIN_TEXT: "text/plain",
  XML: "application/xml",
} as const

export interface LiveSitePost {
  readonly body: Readonly<Record<string, string>>
  readonly findProblems: (answer: unknown, origin: string) => readonly string[]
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

const ROBOTS_TXT = "/robots.txt"

const CACHE_CONTROL = "cache-control"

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
  { contentType: CONTENT_TYPE.HTML, file: ENTRY_SCRIPT, path: ROUTES.HOME },
  { contentType: CONTENT_TYPE.PLAIN_TEXT, path: ROBOTS_TXT },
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
  { contentType: CONTENT_TYPE.HTML, path: ROUTES.COURSES },
  { contentType: CONTENT_TYPE.XML, path: ROUTES.SITEMAPS.COURSES },
  ...IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => ({
    cacheControl: MISSING_FILE_CACHE_CONTROL,
    contentType: CONTENT_TYPE.PLAIN_TEXT,
    path: `${prefix}${MISSING_FILE_NAME}`,
    status: HTTP_STATUS.NOT_FOUND,
  })),
]

const METHOD = { GET: "GET", POST: "POST" } as const

type DeployedEnvironment = keyof typeof DEPLOYED_HOSTS

const wait = async (milliseconds: number): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>()
  setTimeout(resolve, milliseconds)
  await promise
}

const describeCheck = ({ path, post }: LiveSiteCheck): string => (post === undefined ? path : `${path} (${post.name})`)

const describeRequest = (url: URL, check: LiveSiteCheck): string =>
  `${check.post === undefined ? METHOD.GET : METHOD.POST} ${url.origin}${describeCheck(check)}`

const requestInit = (url: URL, { post }: LiveSiteCheck): RequestInit => {
  const init: RequestInit = { redirect: "manual", signal: AbortSignal.timeout(LIVE_SITE_CHECK_TIMEOUT_MS) }
  if (post === undefined) {
    return init
  }

  return {
    ...init,
    body: JSON.stringify(post.body),
    headers: { "content-type": CONTENT_TYPE.JSON, origin: url.origin },
    method: METHOD.POST,
  }
}

const UNSET = "unset"

const expectedStatus = ({ status }: LiveSiteCheck): number => status ?? HTTP_STATUS.OK

const describeAnswer = (status: number, contentType: string | null, caching: readonly string[]): string =>
  [String(status), contentType, ...caching.map((value) => `with Cache-Control ${value}`)].filter((part) => part !== null).join(" ")

const describeDifference = (response: Response, check: LiveSiteCheck): string => {
  const expectedCaching = check.cacheControl === undefined ? [] : [check.cacheControl]
  const answeredCaching = expectedCaching.map(() => response.headers.get(CACHE_CONTROL) ?? UNSET)
  const answered = describeAnswer(response.status, response.headers.get("content-type"), answeredCaching)

  return `answered ${answered} instead of ${describeAnswer(expectedStatus(check), check.contentType, expectedCaching)}`
}

const answersAsExpected = (response: Response, check: LiveSiteCheck): boolean =>
  response.status === expectedStatus(check) &&
  response.headers.get("content-type")?.startsWith(check.contentType) === true &&
  (check.cacheControl === undefined || response.headers.get(CACHE_CONTROL) === check.cacheControl)

const findFileProblems = async (url: URL, page: Response, { contentType, name, reference }: LiveSiteFile): Promise<string[]> => {
  const path = reference.exec(await page.text())?.groups?.["path"]
  if (path === undefined) {
    return [`names no ${name}`]
  }

  const file: LiveSiteCheck = { contentType, path }

  try {
    const response = await fetch(new URL(path, url), requestInit(url, file))

    return answersAsExpected(response, file) ? [] : [`its ${name} ${path} ${describeDifference(response, file)}`]
  } catch (error) {
    return [`its ${name} ${path} did not answer: ${String(error)}`]
  }
}

const findAnswerProblems = async (url: URL, response: Response, { file, post }: LiveSiteCheck): Promise<readonly string[]> => {
  if (post !== undefined) {
    return post.findProblems(await response.json(), url.origin)
  }

  return file === undefined ? [] : findFileProblems(url, response, file)
}

const findProblems = async (url: URL, check: LiveSiteCheck): Promise<string[]> => {
  const request = describeRequest(url, check)

  try {
    const response = await fetch(url, requestInit(url, check))
    if (!answersAsExpected(response, check)) {
      return [`${request} ${describeDifference(response, check)}.`]
    }

    const problems = await findAnswerProblems(url, response, check)

    return problems.length === 0 ? [] : [`${request}: ${problems.join(", ")}.`]
  } catch (error) {
    return [`${request} did not answer: ${String(error)}`]
  }
}

const checkUntilAnswered = async (
  url: URL,
  check: LiveSiteCheck,
  [delay, ...laterDelays] = LIVE_SITE_CHECK_RETRY_DELAYS_MS,
): Promise<string[]> => {
  const problems = await findProblems(url, check)
  if (problems.length === 0 || delay === undefined) {
    return problems
  }

  await wait(delay)

  return checkUntilAnswered(url, check, laterDelays)
}

export const verifyDeployment = async (
  environment: DeployedEnvironment,
  checks: readonly LiveSiteCheck[] = LIVE_SITE_CHECKS,
): Promise<string> => {
  const origin = `https://${DEPLOYED_HOSTS[environment]}`
  const problems = await Promise.all(checks.map((check) => checkUntilAnswered(new URL(check.path, origin), check)))
  const failures = problems.flat()

  if (failures.length > 0) {
    throw new Error([`The ${environment} Worker at ${origin} is deployed but does not answer as expected:`, ...failures].join("\n"))
  }

  return `The ${environment} Worker at ${origin} answered ${checks.map((check) => describeCheck(check)).join(", ")} as expected.`
}
