import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import type { LiveSite } from "~/src/modules/_core/types/live-site"

import { attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

const describeCheck = ({ path, post }: LiveSite["check"]): string => (post ? `${path} (${post.name})` : path)

const describeRequest = ({ check, url }: { readonly check: LiveSite["check"]; readonly url: URL }): string =>
  `${check.post ? HTTP.METHOD.POST : HTTP.METHOD.GET} ${url.origin}${describeCheck(check)}`

const requestInit = ({ liveSiteCheck: { post }, url }: { readonly liveSiteCheck: LiveSite["check"]; readonly url: URL }): RequestInit => {
  const init: RequestInit = { redirect: "manual", signal: AbortSignal.timeout(LIVE_SITE.TIMEOUT_MS) }
  if (post) {
    return {
      ...init,
      body: JSON.stringify(post.body),
      headers: { "content-type": HTTP.CONTENT_TYPE.JSON, origin: url.origin },
      method: HTTP.METHOD.POST,
    }
  }

  return init
}

const UNSET = "unset"

const expectedStatus = ({ status }: LiveSite["check"]): number => status ?? HTTP.STATUS.OK

const expectedCaching = ({ cacheControl }: LiveSite["check"]): string[] => (cacheControl ? [cacheControl] : [])

const describeResponse = ({
  caching,
  contentType,
  status,
}: {
  readonly caching: readonly string[]
  readonly contentType: string | null
  readonly status: number
}): string => [String(status), contentType, ...caching.map((value) => `with Cache-Control ${value}`)].filter(Boolean).join(" ")

const describeDifference = ({ check, response }: { readonly check: LiveSite["check"]; readonly response: Response }): string => {
  const caching = expectedCaching(check)
  const answeredCaching = caching.map(() => response.headers.get(HTTP.HEADER.CACHE_CONTROL) ?? UNSET)
  const received = describeResponse({
    caching: answeredCaching,
    contentType: response.headers.get("content-type"),
    status: response.status,
  })

  return `answered ${received} instead of ${describeResponse({ caching, contentType: check.contentType, status: expectedStatus(check) })}`
}

const respondsAsExpected = ({ check, response }: { readonly check: LiveSite["check"]; readonly response: Response }): boolean =>
  response.status === expectedStatus(check) &&
  response.headers.get("content-type")?.startsWith(check.contentType) === true &&
  expectedCaching(check).every((value) => response.headers.get(HTTP.HEADER.CACHE_CONTROL) === value)

const findFileProblems = async ({
  liveSiteFile: { contentType, name, reference },
  page,
  url,
}: {
  readonly liveSiteFile: LiveSite["file"]
  readonly page: Response
  readonly url: URL
}): Promise<string[]> => {
  const path = reference.exec(await page.text())?.groups?.["path"]
  if (!path) {
    return [`names no ${name}`]
  }

  const file: LiveSite["check"] = { contentType, path }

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
  readonly liveSiteCheck: LiveSite["check"]
  readonly response: Response
  readonly url: URL
}): Promise<readonly string[]> => {
  if (post) {
    return post.findProblems({ answer: await response.json(), origin: url.origin })
  }

  return file ? findFileProblems({ liveSiteFile: file, page: response, url }) : []
}

const requestProblems = async ({ check, url }: { readonly check: LiveSite["check"]; readonly url: URL }): Promise<string[]> => {
  const request = describeRequest({ check, url })

  const response = await fetch(url, requestInit({ liveSiteCheck: check, url }))
  if (respondsAsExpected({ check, response })) {
    const problems = await findAnswerProblems({ liveSiteCheck: check, response, url })

    return problems.map((problem) => `${request}: ${problem}.`)
  }

  return [`${request} ${describeDifference({ check, response })}.`]
}

const findProblems = async ({ check, url }: { readonly check: LiveSite["check"]; readonly url: URL }): Promise<string[]> => {
  const problems = await attemptAsync(() => requestProblems({ check, url }))

  return problems.ok ? problems.value : [`${describeRequest({ check, url })} did not answer: ${problems.error.message}`]
}

const checkUntilResponse = async ({
  check,
  delays = LIVE_SITE.RETRY_DELAYS_MS,
  url,
}: {
  readonly check: LiveSite["check"]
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
  readonly checks?: readonly LiveSite["check"][]
  readonly environment: keyof typeof ENVIRONMENT.DEPLOYED_HOSTS
}): Promise<string> => {
  const origin = `https://${ENVIRONMENT.DEPLOYED_HOSTS[environment]}`
  const problems = await Promise.all(checks.map((check) => checkUntilResponse({ check, url: new URL(check.path, origin) })))
  const failures = problems.flat()
  const [failure] = failures

  if (failure) {
    throw new Error(`The ${environment} Worker at ${origin} is deployed but does not answer as expected:\n${failures.join("\n")}`)
  }

  return `The ${environment} Worker at ${origin} answered ${checks.map((check) => describeCheck(check)).join(", ")} as expected.`
}
