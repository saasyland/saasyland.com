import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { LiveSite } from "~/src/modules/_core/types/live-site"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { totalOf } from "~/src/lib/collections/total"
import { verifyDeployment } from "~/src/lib/deploy/deployment"
import { pageNaming, workingEntryScript, workingResponse } from "~/src/lib/testing/lib/live-site"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LOOKUP = {
  contentType: HTTP.CONTENT_TYPE.JSON,
  path: "/api/lookup",
  post: {
    body: { term: "deployment" },

    findProblems: async ({ origin, response }) =>
      testingZodSchemas.problemsAnswer.parse(await response.json()).problems.map((problem) => `${problem} on ${origin}`),

    name: "lookup",
  },
} satisfies LiveSite["check"]

const CHECKS: readonly LiveSite["check"][] = [...LIVE_SITE_CHECKS.filter(({ post }) => !post), LOOKUP]

const PRODUCTION_ORIGIN = `https://${APP_DOMAIN}`

const PREVIEW_ORIGIN = `https://${APP_PREVIEW_DOMAIN}`

const BARE_HTML = "text/html"

const HTML = "text/html; charset=utf-8"

const JSON_BODY = "application/json"

const XML = "application/xml"

const JAVASCRIPT = "text/javascript"

const IMMUTABLE = "public, max-age=31536000, immutable"

const CHECKED_PATHS = CHECKS.map(({ path }) => path)

const REQUESTED_PATHS = [...CHECKED_PATHS, TESTING.ENTRY_SCRIPT_PATH]

const MISSING_FILES = STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => `${prefix}${LIVE_SITE.MISSING_FILE_NAME}`)

const [MISSING_BUILD_FILE = ""] = MISSING_FILES

const DESCRIBED_CHECKS = CHECKED_PATHS.map((path) => (path === LOOKUP.path ? `${path} (${LOOKUP.post.name})` : path))

const ATTEMPTS = LIVE_SITE.RETRY_DELAYS_MS.length + 1

const EVERY_RETRY_MS = totalOf({ rows: LIVE_SITE.RETRY_DELAYS_MS, value: (delay) => delay })

type Answer = () => Promise<Response>

const page =
  ({ contentType, status }: { readonly contentType: string; readonly status: number }): Answer =>
  () =>
    Promise.resolve(new Response("body", { headers: { "content-type": contentType }, status }))

const untyped =
  (status: number): Answer =>
  () =>
    Promise.resolve(new Response(null, { status }))

const missingFile =
  ({ headers, status }: { readonly headers: Readonly<Record<string, string>>; readonly status: number }): Answer =>
  () =>
    Promise.resolve(new Response("", { headers, status }))

const homeNaming =
  (body: string): Answer =>
  () =>
    Promise.resolve(new Response(body, { headers: { "content-type": HTML } }))

const lookupResponse =
  ({ problems, status }: { readonly problems: readonly string[]; readonly status: number }): Answer =>
  () =>
    Promise.resolve(Response.json({ problems }, { status }))

const WORKING_SITE: Readonly<Record<string, Answer>> = {
  ...Object.fromEntries(CHECKS.map((check) => [check.path, () => Promise.resolve(workingResponse(check))])),
  [TESTING.ENTRY_SCRIPT_PATH]: () => Promise.resolve(workingEntryScript()),
  [LOOKUP.path]: lookupResponse({ problems: [], status: HTTP.STATUS.OK }),
}

const fetchMock = vi.fn<(input: URL, init: RequestInit) => Promise<Response>>()

const serve = (overrides: Readonly<Record<string, Answer>> = {}): void => {
  const answers = { ...WORKING_SITE, ...overrides }
  fetchMock.mockImplementation((url) => {
    const answer = answers[url.pathname]
    if (answer) {
      return answer()
    }

    return Promise.reject(new Error(`unexpected request to ${url.href}`))
  })
}

const requestsFor = (path: string): number => fetchMock.mock.calls.filter(([url]) => url.pathname === path).length

const productionRefusal = (...problems: readonly string[]): Error =>
  new Error([`The production Worker at ${PRODUCTION_ORIGIN} is deployed but does not answer as expected:`, ...problems].join("\n"))

const expectProductionRefusal = async (expected: Error | string): Promise<void> => {
  await Promise.all([
    expect(verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PRODUCTION })).rejects.toThrow(expected),
    vi.advanceTimersByTimeAsync(EVERY_RETRY_MS),
  ])
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

describe("the live site checks", () => {
  it("checks each request once", () => {
    const requests = LIVE_SITE_CHECKS.map(({ path, post }) => [path, post?.name].join(" "))

    expect(new Set(requests).size).toBe(requests.length)
  })

  it("asks for a file that no build writes under every path whose files browsers keep for a year, and expects a 404 that nothing may keep", () => {
    expect(LIVE_SITE_CHECKS.filter(({ status = HTTP.STATUS.OK }) => status !== HTTP.STATUS.OK)).toStrictEqual(
      MISSING_FILES.map((path) => ({
        cacheControl: HTTP.CACHE_CONTROL.NO_STORE,
        contentType: HTTP.CONTENT_TYPE.PLAIN_TEXT,
        path,
        status: HTTP.STATUS.NOT_FOUND,
      })),
    )
  })

  it("follows the home page to the entry script it names, and no other page", () => {
    expect(LIVE_SITE_CHECKS.filter(({ file }) => file).map(({ file, path }) => [path, file?.name])).toStrictEqual([
      [ROUTES.HOME, "entry script"],
    ])
  })
})

describe("verifyDeployment on a working site", () => {
  it.each([
    [ENVIRONMENT.NAME.PRODUCTION, PRODUCTION_ORIGIN],
    [ENVIRONMENT.NAME.PREVIEW, PREVIEW_ORIGIN],
  ] as const)("asks the %s Worker on its custom domain for every checked path", async (environment, origin) => {
    serve()

    await expect(verifyDeployment({ checks: CHECKS, environment })).resolves.toBe(
      `The ${environment} Worker at ${origin} answered ${DESCRIBED_CHECKS.join(", ")} as expected.`,
    )
    expect(fetchMock.mock.calls.map(([url]) => url.href).toSorted(codeUnitOrder)).toStrictEqual(
      REQUESTED_PATHS.map((path) => `${origin}${path}`).toSorted(codeUnitOrder),
    )
  })

  it("asks once per path and once for the home page's entry script, without following a redirect, and stops waiting on a path that hangs", async () => {
    serve()
    const { signal } = new AbortController()
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal)

    await verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PRODUCTION })

    expect(fetchMock).toHaveBeenCalledTimes(REQUESTED_PATHS.length)
    expect(new Set(fetchMock.mock.calls.map(([, { redirect }]) => redirect))).toStrictEqual(new Set(["manual"]))
    expect(timeout.mock.calls).toStrictEqual(REQUESTED_PATHS.map(() => [LIVE_SITE.TIMEOUT_MS]))
    expect(fetchMock.mock.calls.map(([, init]) => init.signal)).toStrictEqual(REQUESTED_PATHS.map(() => signal))
  })

  it("posts a check's JSON body from the site's own origin and fetches every other path without a body", async () => {
    serve()

    await verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PREVIEW })

    const posts = fetchMock.mock.calls.filter(([url]) => url.pathname === LOOKUP.path).map(([, init]) => init)

    expect(posts).toStrictEqual([
      expect.objectContaining({
        body: JSON.stringify(LOOKUP.post.body),
        headers: { "content-type": JSON_BODY, origin: PREVIEW_ORIGIN },
        method: HTTP.METHOD.POST,
      }),
    ])
    expect(fetchMock.mock.calls.filter(([url]) => url.pathname !== LOOKUP.path).map(([, init]) => [init.method, init.body])).toStrictEqual(
      REQUESTED_PATHS.slice(1).map(() => [undefined, undefined]),
    )
  })

  it("finds the entry script whatever the order of its attributes, and asks for it on the site's own origin", async () => {
    const entry = "/_build/index-Cb2at9Gp.js"
    serve({
      "/": homeNaming(`<script nonce="2268cc8e" src="${entry}" async="" type="module"></script>`),
      [entry]: page({ contentType: JAVASCRIPT, status: HTTP.STATUS.OK }),
    })

    await verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PREVIEW })

    expect(requestsFor(entry)).toBe(1)
    expect(fetchMock.mock.calls.filter(([url]) => url.pathname === entry).map(([url]) => url.origin)).toStrictEqual([PREVIEW_ORIGIN])
  })
})

describe("verifyDeployment on a site that answers wrongly", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it("refuses a home page that cannot render", async () => {
    serve({ "/": page({ contentType: HTML, status: HTTP.STATUS.INTERNAL_SERVER_ERROR }) })

    await expectProductionRefusal(productionRefusal(`GET ${PRODUCTION_ORIGIN}/ answered 500 ${HTML} instead of 200 ${HTML}.`))
  })

  it("refuses a home page that redirects, naming the status alone when there is no content type", async () => {
    serve({ "/": untyped(302) })

    const refusal = new Error(
      [
        `The preview Worker at ${PREVIEW_ORIGIN} is deployed but does not answer as expected:`,
        `GET ${PREVIEW_ORIGIN}/ answered 302 instead of 200 ${HTML}.`,
      ].join("\n"),
    )

    await Promise.all([
      expect(verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PREVIEW })).rejects.toThrow(refusal),
      vi.advanceTimersByTimeAsync(EVERY_RETRY_MS),
    ])
  })

  it("refuses a home page that does not name its charset", async () => {
    serve({ "/": page({ contentType: BARE_HTML, status: HTTP.STATUS.OK }) })

    await expectProductionRefusal(`GET ${PRODUCTION_ORIGIN}/ answered 200 ${BARE_HTML} instead of 200 ${HTML}.`)
  })

  it("refuses a page that answers 200 with no content type", async () => {
    serve({ "/": untyped(200) })

    await expectProductionRefusal(`GET ${PRODUCTION_ORIGIN}/ answered 200 instead of 200 ${HTML}.`)
  })

  it("refuses an API endpoint that fails, as when the Worker is missing a secret", async () => {
    serve({ [ROUTES.API.INDEX]: page({ contentType: JSON_BODY, status: HTTP.STATUS.INTERNAL_SERVER_ERROR }) })

    await expectProductionRefusal(
      productionRefusal(`GET ${PRODUCTION_ORIGIN}${ROUTES.API.INDEX} answered 500 ${JSON_BODY} instead of 200 application/json.`),
    )
  })

  it("refuses a robots.txt rendered by the Worker instead of served as a static file", async () => {
    serve({ [ROUTES.ROBOTS_TXT]: page({ contentType: HTML, status: HTTP.STATUS.NOT_FOUND }) })

    await expectProductionRefusal(`GET ${PRODUCTION_ORIGIN}/robots.txt answered 404 ${HTML} instead of 200 text/plain.`)
  })

  it("refuses a sitemap the build did not write, which the Worker answers with its HTML 404 page", async () => {
    serve({ [ROUTES.SITEMAPS.INDEX]: page({ contentType: HTML, status: HTTP.STATUS.NOT_FOUND }) })

    await expectProductionRefusal(`GET ${PRODUCTION_ORIGIN}/sitemap.xml answered 404 ${HTML} instead of 200 ${XML}.`)
  })

  it("reports a path that does not answer at all", async () => {
    serve({ [ROUTES.API.INDEX]: () => Promise.reject(new TypeError("fetch failed")) })

    await expectProductionRefusal(`GET ${PRODUCTION_ORIGIN}/api did not answer: fetch failed`)
  })

  it("lists every path that failed, in the order it checks them, and only those", async () => {
    serve({
      "/": page({ contentType: HTML, status: HTTP.STATUS.INTERNAL_SERVER_ERROR }),
      [ROUTES.API.INDEX]: page({ contentType: HTML, status: HTTP.STATUS.NOT_FOUND }),
    })

    await expectProductionRefusal(
      productionRefusal(
        `GET ${PRODUCTION_ORIGIN}/ answered 500 ${HTML} instead of 200 ${HTML}.`,
        `GET ${PRODUCTION_ORIGIN}/api answered 404 ${HTML} instead of 200 application/json.`,
      ),
    )
  })

  it(`asks a failing path ${ATTEMPTS} times before giving up, and every other path once`, async () => {
    serve({ [ROUTES.SITEMAPS.INDEX]: page({ contentType: HTML, status: HTTP.STATUS.INTERNAL_SERVER_ERROR }) })

    await expectProductionRefusal("/sitemap.xml answered 500")

    expect(requestsFor(ROUTES.SITEMAPS.INDEX)).toBe(ATTEMPTS)
    expect(CHECKED_PATHS.filter((path) => path !== ROUTES.SITEMAPS.INDEX).map((path) => requestsFor(path))).toStrictEqual(
      CHECKED_PATHS.slice(1).map(() => 1),
    )
  })

  it("waits before asking again, so a version still spreading across Cloudflare can take over", async () => {
    const home = vi
      .fn<Answer>()
      .mockImplementationOnce(page({ contentType: HTML, status: HTTP.STATUS.INTERNAL_SERVER_ERROR }))
      .mockImplementation(homeNaming(pageNaming(TESTING.ENTRY_SCRIPT_PATH)))
    serve({ "/": home })

    const verifying = verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PRODUCTION })
    await vi.advanceTimersByTimeAsync(LIVE_SITE.RETRY_DELAY_MS - 1)

    expect(home).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(1)

    await expect(verifying).resolves.toContain("as expected")
    expect(home).toHaveBeenCalledTimes(2)
  })
})

describe("verifyDeployment on a site whose files answer wrongly", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it("refuses a home page whose entry script is missing, which leaves every visitor without JavaScript", async () => {
    serve({
      [TESTING.ENTRY_SCRIPT_PATH]: missingFile({
        headers: { "cache-control": HTTP.CACHE_CONTROL.NO_STORE },
        status: HTTP.STATUS.NOT_FOUND,
      }),
    })

    await expectProductionRefusal(
      productionRefusal(
        `GET ${PRODUCTION_ORIGIN}/: its entry script ${TESTING.ENTRY_SCRIPT_PATH} answered 404 text/plain;charset=UTF-8 instead of 200 ${JAVASCRIPT}.`,
      ),
    )

    expect(requestsFor(TESTING.ENTRY_SCRIPT_PATH)).toBe(ATTEMPTS)
  })

  it("refuses an entry script that answers with a page instead of JavaScript", async () => {
    serve({ [TESTING.ENTRY_SCRIPT_PATH]: page({ contentType: HTML, status: HTTP.STATUS.OK }) })

    await expectProductionRefusal(`its entry script ${TESTING.ENTRY_SCRIPT_PATH} answered 200 ${HTML} instead of 200 ${JAVASCRIPT}.`)
  })

  it("reports an entry script that does not answer at all", async () => {
    serve({ [TESTING.ENTRY_SCRIPT_PATH]: () => Promise.reject(new TypeError("fetch failed")) })

    await expectProductionRefusal(
      productionRefusal(`GET ${PRODUCTION_ORIGIN}/: its entry script ${TESTING.ENTRY_SCRIPT_PATH} did not answer: fetch failed.`),
    )
  })

  it("refuses a home page that names no entry script", async () => {
    serve({ "/": homeNaming("<html><script>inline()</script></html>") })

    await expectProductionRefusal(productionRefusal(`GET ${PRODUCTION_ORIGIN}/: names no entry script.`))
  })

  it("asks for the entry script again while the version that has it is still spreading across Cloudflare", async () => {
    const entry = vi
      .fn<Answer>()
      .mockImplementationOnce(missingFile({ headers: {}, status: HTTP.STATUS.NOT_FOUND }))
      .mockImplementation(page({ contentType: JAVASCRIPT, status: HTTP.STATUS.OK }))
    serve({ [TESTING.ENTRY_SCRIPT_PATH]: entry })

    const verifying = verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PRODUCTION })
    await vi.advanceTimersByTimeAsync(EVERY_RETRY_MS)

    await expect(verifying).resolves.toContain("as expected")
    expect(entry).toHaveBeenCalledTimes(2)
    expect(requestsFor("/")).toBe(2)
  })

  it("follows the entry script the page names now, not the one an earlier answer named", async () => {
    const later = "/_build/index-Cb2at9Gp.js"
    const home = vi
      .fn<Answer>()
      .mockImplementationOnce(homeNaming(pageNaming(TESTING.ENTRY_SCRIPT_PATH)))
      .mockImplementation(homeNaming(pageNaming(later)))
    serve({
      "/": home,
      [TESTING.ENTRY_SCRIPT_PATH]: missingFile({ headers: {}, status: HTTP.STATUS.NOT_FOUND }),
      [later]: page({ contentType: JAVASCRIPT, status: HTTP.STATUS.OK }),
    })

    const verifying = verifyDeployment({ checks: CHECKS, environment: ENVIRONMENT.NAME.PRODUCTION })
    await vi.advanceTimersByTimeAsync(EVERY_RETRY_MS)

    await expect(verifying).resolves.toContain("as expected")
    expect([requestsFor(TESTING.ENTRY_SCRIPT_PATH), requestsFor(later)]).toStrictEqual([1, 1])
  })

  it("refuses a missing file whose 404 browsers would keep for a year, as when Cloudflare's static files answer it and not the Worker", async () => {
    serve({ [MISSING_BUILD_FILE]: missingFile({ headers: { "cache-control": IMMUTABLE }, status: HTTP.STATUS.NOT_FOUND }) })

    await expectProductionRefusal(
      productionRefusal(
        `GET ${PRODUCTION_ORIGIN}${MISSING_BUILD_FILE} answered 404 text/plain;charset=UTF-8 with Cache-Control ${IMMUTABLE} instead of 404 text/plain with Cache-Control ${HTTP.CACHE_CONTROL.NO_STORE}.`,
      ),
    )
  })

  it("refuses a missing file's 404 that says nothing about caching, as the page for an unknown address does", async () => {
    serve({ [MISSING_BUILD_FILE]: page({ contentType: HTML, status: HTTP.STATUS.NOT_FOUND }) })

    await expectProductionRefusal(
      `GET ${PRODUCTION_ORIGIN}${MISSING_BUILD_FILE} answered 404 ${HTML} with Cache-Control unset instead of 404 text/plain with Cache-Control ${HTTP.CACHE_CONTROL.NO_STORE}.`,
    )
  })

  it("refuses a file that should be missing and is served", async () => {
    serve({
      [MISSING_BUILD_FILE]: missingFile({ headers: { "cache-control": IMMUTABLE, "content-type": JAVASCRIPT }, status: HTTP.STATUS.OK }),
    })

    await expectProductionRefusal(
      `GET ${PRODUCTION_ORIGIN}${MISSING_BUILD_FILE} answered 200 ${JAVASCRIPT} with Cache-Control ${IMMUTABLE} instead of 404 text/plain with Cache-Control ${HTTP.CACHE_CONTROL.NO_STORE}.`,
    )
  })
})

describe("verifyDeployment on a site whose posted check fails", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it("names the posted request and the check when its endpoint fails", async () => {
    serve({ [LOOKUP.path]: lookupResponse({ problems: [], status: HTTP.STATUS.INTERNAL_SERVER_ERROR }) })

    await expectProductionRefusal(
      productionRefusal(`POST ${PRODUCTION_ORIGIN}${LOOKUP.path} (lookup) answered 500 ${JSON_BODY} instead of 200 ${JSON_BODY}.`),
    )
  })

  it("reports every problem the check finds in the answer, which it judges against the site's own origin", async () => {
    serve({ [LOOKUP.path]: lookupResponse({ problems: ["no match", "stale index"], status: HTTP.STATUS.OK }) })

    await expectProductionRefusal(
      productionRefusal(
        `POST ${PRODUCTION_ORIGIN}${LOOKUP.path} (lookup): no match on ${PRODUCTION_ORIGIN}.`,
        `POST ${PRODUCTION_ORIGIN}${LOOKUP.path} (lookup): stale index on ${PRODUCTION_ORIGIN}.`,
      ),
    )

    expect(requestsFor(LOOKUP.path)).toBe(ATTEMPTS)
  })
})
