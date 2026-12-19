import { env } from "cloudflare:workers"

import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { readWorker } from "~/src/platform/cloudflare-config"
import { IMMUTABLE_FILE_PATH_PREFIXES, MEDIA_PATH_PREFIX } from "~/src/platform/static-files"
import { createEdgeCache } from "~/src/platform/testing/mocks/cache"
import { flushWaitUntil, takeAnalyticsDataPoints } from "~/src/platform/testing/mocks/cloudflare"
import { setPolarProductPrice } from "~/src/platform/testing/mocks/polar"

import { POLAR_SERVER, polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { readPriceSnapshot, refreshPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import {
  CACHE_CONTROL,
  CONTENT_SECURITY_POLICY,
  CONTENT_TYPE,
  COUNTRY_HEADER,
  ENVIRONMENT,
  FETCH_METADATA,
  FETCH_SITE,
  HTTPS_SECURITY_HEADERS,
  HTTP_METHOD,
  HTTP_STATUS,
  SECURITY_HEADER,
  SECURITY_HEADERS,
  SELF_FRAMING,
} from "~/src/modules/_core/constants/api"
import { SITEMAP_CONTENT_TYPE } from "~/src/modules/_core/constants/seo"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { BUSINESS_LOGO_PATH_PREFIX } from "~/src/modules/business-profile/business-profile.logo"
import { COURSE_COVER_PATH_PREFIX } from "~/src/modules/course/course.cover"
import { bundleObjectKey, signBundle } from "~/src/modules/license/license.bundles"
import { BUNDLE_PATH_PREFIX, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { PPP_ATTRIBUTE, TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { SESSION_ATTRIBUTE, SESSION_COOKIE_NAMES } from "~/src/modules/session/session.constants"

import { STAR_COUNT_REFRESH_SCHEDULE } from "~/src/data/repository-stars"

import { documentPolicy } from "~/src/lib/content-security-policy"

import { ROUTES } from "~/src/routes"
import worker from "~/src/server"

const fetchHandler = vi.hoisted(() => vi.fn<(request: Request, options: { context: { nonce: string } }) => Promise<Response>>())

const rewriteHandlers = vi.hoisted(() => vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>())
const transformPage = vi.hoisted(() => vi.fn<(page: Response) => Response>())
const starCountRewrite = vi.hoisted(() => vi.fn((page: Response, _context: { locale: string }) => page))
const starCountRefresh = vi.hoisted(() => vi.fn<() => Promise<void>>())

class TestHTMLRewriter implements HTMLRewriter {
  on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  onDocument(): this {
    return this
  }

  transform(page: Response): Response {
    return transformPage(page)
  }
}

vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: fetchHandler } }))

vi.mock(import("~/src/integrations/github/github.rewrite"), () => ({ rewriteStarCount: starCountRewrite }))

vi.mock(import("~/src/integrations/github/github.stars"), async (importOriginal) => ({
  ...(await importOriginal()),
  refreshStarCount: starCountRefresh,
}))

beforeEach(() => {
  vi.stubEnv("DEV", false)
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
  rewriteHandlers.mockReset()
  transformPage.mockReset()
  transformPage.mockImplementation((page) => page)
  fetchHandler.mockReset()
  fetchHandler.mockResolvedValue(new Response("rendered", { headers: { "Set-Cookie": "session=kept" } }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
const headersNamed = ({
  names,
  response,
}: {
  readonly names: readonly string[]
  readonly response: Response
}): Record<string, string | null> => Object.fromEntries(names.map((name) => [name, response.headers.get(name)]))

const POLICY_HEADER = SECURITY_HEADER.CONTENT_SECURITY_POLICY

const { [POLICY_HEADER]: BASE_POLICY, ...OTHER_SECURITY_HEADERS } = SECURITY_HEADERS

const renderedNonce = (call: number): string => fetchHandler.mock.calls[call]?.[1].context.nonce ?? ""

it.each([
  { kind: "page", url: "http://localhost/" },
  { kind: "API", url: "http://localhost/api/auth/session" },
  { kind: "locale redirect", url: "http://localhost/pl/docs" },
])("sends the security headers with a $kind response", async ({ url }) => {
  const response = await worker.fetch(new Request(url), env)

  expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
  expect(response.headers.get(POLICY_HEADER)?.split("; ")).toEqual(expect.arrayContaining(BASE_POLICY.split("; ")))
})

it("gives every page the Worker renders a script policy with a nonce of its own, and hands that nonce to TanStack Start", async () => {
  const first = await worker.fetch(new Request("http://localhost/auth/sign-in"), env)
  const second = await worker.fetch(new Request("http://localhost/auth/sign-in"), env)

  expect(renderedNonce(0)).toMatch(/^[\da-f]{32}$/u)
  expect(renderedNonce(1)).not.toBe(renderedNonce(0))
  expect(first.headers.get(POLICY_HEADER)).toBe(
    documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: renderedNonce(0) }),
  )
  expect(second.headers.get(POLICY_HEADER)).toBe(
    documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: renderedNonce(1) }),
  )
  expect(first.headers.get(POLICY_HEADER)).toContain("frame-ancestors 'none'")
})

const FRAME_OPTIONS_HEADER = SECURITY_HEADER.FRAME_OPTIONS

it.each([ROUTES.PREVIEW.LANDING, `/pl-PL${ROUTES.PREVIEW.LANDING}`])(
  "lets only the site itself frame the landing preview at %s, and nothing frame any other page",
  async (path) => {
    const preview = await worker.fetch(new Request(`http://localhost${path}`), env)
    const page = await worker.fetch(new Request("http://localhost/auth/sign-in"), env)

    expect(preview.headers.get(POLICY_HEADER)).toBe(
      documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: renderedNonce(0) }).replace(
        CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
        SELF_FRAMING.FRAME_ANCESTORS,
      ),
    )
    expect(preview.headers.get(FRAME_OPTIONS_HEADER)).toBe(SELF_FRAMING.FRAME_OPTIONS)
    expect(page.headers.get(POLICY_HEADER)).toContain(CONTENT_SECURITY_POLICY.FRAME_ANCESTORS)
    expect(page.headers.get(FRAME_OPTIONS_HEADER)).toBe(SECURITY_HEADERS[FRAME_OPTIONS_HEADER])
  },
)

it.each([
  { origin: "https://polar.sh", server: POLAR_SERVER.PRODUCTION },
  { origin: "https://sandbox.polar.sh", server: POLAR_SERVER.SANDBOX },
])("lets a page of a Worker on the Polar $server server frame only that server's checkout", async ({ origin, server }) => {
  const response = await worker.fetch(new Request("http://localhost/app/license"), { ...env, POLAR_SERVER: server })

  expect(response.headers.get(POLICY_HEADER)).toContain(`; frame-src ${origin};`)
})

it("renders pages on the dev server under the base policy, because Vite's own inline scripts carry no nonce", async () => {
  vi.stubEnv("DEV", true)
  const request = new Request("http://localhost/auth/sign-in")

  const response = await worker.fetch(request, env)

  expect(response.headers.get(POLICY_HEADER)).toBe(BASE_POLICY)
  expect(fetchHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
})

const prerenderedPage = (): Response =>
  new Response("<html>Page</html>", {
    headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Content-Type": "text/html", ETag: '"page"' },
  })

const nonceOnScripts = async (): Promise<unknown[][]> => {
  const handlers = new Map(rewriteHandlers.mock.calls).get(`script:not([type="${CONTENT_TYPE.LD_JSON}"])`)
  const setAttribute = vi.fn()
  if (!handlers?.element) {
    throw new Error("The Worker registered no script handler")
  }

  await Reflect.apply(handlers.element.bind(handlers), handlers, [{ setAttribute }])

  return setAttribute.mock.calls
}

const policyNonce = (response: Response): string =>
  /'nonce-(?<nonce>[\da-f]{32})'/u.exec(response.headers.get(POLICY_HEADER) ?? "")?.groups?.["nonce"] ?? ""

it("gives every prerendered page a nonce of its own in the header, and on the scripts of its HTML, as Cloudflare's edge needs", async () => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage()).mockResolvedValueOnce(prerenderedPage())

  const first = await worker.fetch(new Request("http://localhost/docs"), env)
  const firstScripts = await nonceOnScripts()
  rewriteHandlers.mockClear()
  const second = await worker.fetch(new Request("http://localhost/docs"), env)

  expect(first.headers.get(POLICY_HEADER)).toBe(
    documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: policyNonce(first) }),
  )
  expect(policyNonce(second)).not.toBe(policyNonce(first))
  expect(firstScripts).toStrictEqual([["nonce", policyNonce(first)]])
  expect(await nonceOnScripts()).toStrictEqual([["nonce", policyNonce(second)]])
  expect(fetchHandler).not.toHaveBeenCalled()
})

it.each(["prerendered", "rendered"])(
  "keeps no validator on %s HTML and makes it private, so no cached copy is reused with another response's nonce",
  async (source) => {
    if (source === "prerendered") {
      vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())
    } else {
      fetchHandler.mockResolvedValueOnce(prerenderedPage())
    }

    const response = await worker.fetch(new Request("http://localhost/docs"), env)

    expect(headersNamed({ names: ["cache-control", "content-length", "etag", "last-modified"], response })).toStrictEqual({
      "cache-control": CACHE_CONTROL.REVALIDATE,
      "content-length": null,
      etag: null,
      "last-modified": null,
    })
  },
)

it.each([
  { kind: "locale redirect", url: "http://localhost/pl/docs" },
  { kind: "file the Worker serves itself", url: `http://localhost${MEDIA_PATH_PREFIX}/videos/unsigned/master.m3u8` },
])("keeps a $kind on the base policy and rewrites nothing", async ({ url }) => {
  const response = await worker.fetch(new Request(url), env)

  expect(response.headers.get(POLICY_HEADER)).toBe(BASE_POLICY)
  expect(rewriteHandlers).not.toHaveBeenCalled()
  expect(fetchHandler).not.toHaveBeenCalled()
})

it("replaces a security header that an asset rule or the response already set, so the Worker's set is the only one", async () => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(
    new Response("font", { headers: { "Content-Security-Policy": "default-src *", "X-Frame-Options": "SAMEORIGIN" } }),
  )

  const response = await worker.fetch(new Request("http://localhost/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2"), env)

  expect(headersNamed({ names: Object.keys(SECURITY_HEADERS), response })).toStrictEqual(SECURITY_HEADERS)
})

it("asks browsers to keep using HTTPS only on HTTPS responses", async () => {
  const secure = await worker.fetch(new Request("https://example.com/"), env)
  const local = await worker.fetch(new Request("http://localhost/"), env)

  expect(headersNamed({ names: Object.keys(HTTPS_SECURITY_HEADERS), response: secure })).toStrictEqual(HTTPS_SECURITY_HEADERS)
  expect(local.headers.get("strict-transport-security")).toBeNull()
})

it.each([
  ["/pl/docs", "/pl-PL/docs"],
  ["/docs/", "/docs"],
])("canonicalizes %s to %s before asking the static files or rendering", async (path, canonical) => {
  const assets = vi.spyOn(env.ASSETS, "fetch")

  const response = await worker.fetch(new Request(`http://localhost${path}?search=one`), env)
  expect(response.status).toBe(HTTP_STATUS.PERMANENT_REDIRECT)
  expect(response.headers.get("location")).toBe(`http://localhost${canonical}?search=one`)
  expect(response.headers.get("link")).toBeNull()
  expect(assets).not.toHaveBeenCalled()
  expect(fetchHandler).not.toHaveBeenCalled()
})
it("sends a request for a page that moved to its successor before locale handling and rendering", async () => {
  const response = await worker.fetch(new Request("http://localhost/pl/signup?ref=old"), env)
  expect(response.status).toBe(HTTP_STATUS.MOVED_PERMANENTLY)
  expect(response.headers.get("location")).toBe(`http://localhost/pl-PL${ROUTES.AUTH.SIGN_UP}?ref=old`)
  expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
  expect(fetchHandler).not.toHaveBeenCalled()
})
it("renders a page without a prerendered asset through TanStack Start", async () => {
  const request = new Request("http://localhost/")
  const response = await worker.fetch(request, env)
  expect(await response.text()).toBe("rendered")
  expect(fetchHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
})
it("sets the document locale without discarding authentication cookies", async () => {
  const response = await worker.fetch(new Request("http://localhost/pl-PL/docs"), env)
  expect(response.headers.get("set-cookie")).toContain(`${I18N.COOKIE_NAME}=pl-PL`)
  expect(response.headers.get("set-cookie")).toContain("session=kept")
  expect(await response.text()).toBe("rendered")
})
it("leaves API requests and their cookies to the handler", async () => {
  const response = await worker.fetch(
    new Request("http://localhost/api/auth/session", { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }),
    env,
  )
  expect(response.headers.get("set-cookie")).toBe("session=kept")
})

const askedOfStaticFiles = (assets: {
  readonly mock: { readonly calls: readonly (readonly [RequestInfo | URL, ...unknown[]])[] }
}): Request[] => assets.mock.calls.map(([asked]) => new Request(asked))

it.each([
  ["/", "/index.html"],
  ["/docs", "/docs/index.html"],
  ["/pl-PL/docs/getting-started?from=search", "/pl-PL/docs/getting-started/index.html?from=search"],
])("looks for the prerendered page of %s in the file the build wrote for it, %s", async (page, file) => {
  const assets = vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())

  const response = await worker.fetch(new Request(`http://localhost${page}`, { headers: { "accept-encoding": "br" }, method: "HEAD" }), env)

  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(askedOfStaticFiles(assets).map(({ headers, method, url }) => [method, url, headers.get("accept-encoding")])).toStrictEqual([
    ["HEAD", `http://localhost${file}`, "br"],
  ])
  expect(fetchHandler).not.toHaveBeenCalled()
})

it.each(["/docs/index.html", "/images/missing.png"])(
  "finds no prerendered page for %s, which is no page's address, and leaves it to TanStack Start",
  async (pathname) => {
    const assets = vi.spyOn(env.ASSETS, "fetch")

    const response = await worker.fetch(new Request(`http://localhost${pathname}`), env)

    expect(askedOfStaticFiles(assets).map(({ url }) => url)).toStrictEqual([`http://localhost${pathname}/index.html`])
    expect(await response.text()).toBe("rendered")
  },
)

const MISSING_FILES = IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => `${prefix}index-D6V8qOfL.js`)

it.each(MISSING_FILES)(
  "answers a request for %s, a file this version does not have, with a 404 that no browser or cache may keep",
  async (pathname) => {
    const request = new Request(`https://localhost${pathname}`)
    const assets = vi.spyOn(env.ASSETS, "fetch")

    const response = await worker.fetch(request, env)

    expect(assets).toHaveBeenCalledExactlyOnceWith(request)
    expect(response.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(response.headers.get("cache-control")).toBe(CACHE_CONTROL.NO_STORE)
    expect(await response.text()).toBe("")
    expect(headersNamed({ names: Object.keys({ ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS }), response })).toStrictEqual({
      ...SECURITY_HEADERS,
      ...HTTPS_SECURITY_HEADERS,
    })
    expect(fetchHandler).not.toHaveBeenCalled()
  },
)

it("drops the caching that the static files' header rules give a missing file's address, a year as if the file existed", async () => {
  const [pathname = ""] = MISSING_FILES
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(
    new Response("", { headers: { "Cache-Control": CACHE_CONTROL.IMMUTABLE }, status: HTTP_STATUS.NOT_FOUND }),
  )

  const response = await worker.fetch(new Request(`http://localhost${pathname}`), env)

  expect(response.headers.get("cache-control")).toBe(CACHE_CONTROL.NO_STORE)
})

it.each(MISSING_FILES)(
  "hands on %s unchanged when the static files have it, with the caching their header rules give it",
  async (pathname) => {
    const file = new Response("file", {
      headers: { "Cache-Control": CACHE_CONTROL.IMMUTABLE, "Content-Type": "text/javascript" },
    })
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(file)

    const response = await worker.fetch(new Request(`http://localhost${pathname}`), env)

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.body).toBe(file.body)
    expect(headersNamed({ names: ["cache-control", "content-type"], response })).toStrictEqual({
      "cache-control": CACHE_CONTROL.IMMUTABLE,
      "content-type": "text/javascript",
    })
    expect(fetchHandler).not.toHaveBeenCalled()
  },
)

it("serves prerendered HTML through the locale middleware without rerendering", async () => {
  const assets = vi
    .spyOn(env.ASSETS, "fetch")
    .mockResolvedValueOnce(new Response("static Polish page", { headers: { "Content-Type": "text/html" } }))
  const response = await worker.fetch(new Request("http://localhost/pl-PL/docs"), env)
  expect(await response.text()).toBe("static Polish page")
  expect(response.headers.get("set-cookie")).toContain(`${I18N.COOKIE_NAME}=pl-PL`)
  expect(fetchHandler).not.toHaveBeenCalled()
  assets.mockRestore()
})

it.each(["prerendered", "rendered"])("names UTF-8 as the encoding of %s HTML served as bare text/html", async (source) => {
  if (source === "prerendered") {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())
  } else {
    fetchHandler.mockResolvedValueOnce(prerenderedPage())
  }

  const response = await worker.fetch(new Request("https://localhost/docs"), env)

  expect(response.headers.get("content-type")).toBe(withUtf8Charset(CONTENT_TYPE.HTML))
})

it.each(["prerendered", "rendered"])("preloads the fonts for %s HTML, keeping the links and cookies the response set", async (source) => {
  const html = new Response("<html>Page</html>", {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Length": "17",
      "Content-Type": "text/html; charset=utf-8",
      ETag: '"page"',
      Link: "</feed.xml>; rel=alternate",
      "Set-Cookie": "session=kept; HttpOnly",
    },
  })
  if (source === "prerendered") {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(html)
  } else {
    fetchHandler.mockResolvedValueOnce(html)
  }

  const response = await worker.fetch(new Request("https://localhost/docs"), env)

  expect(response.body).toBe(html.body)
  expect(await response.text()).toBe("<html>Page</html>")
  expect(response.headers.get("link")?.split(", ")).toEqual([
    "</feed.xml>; rel=alternate",
    '</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
    '</fonts/797e433ab948586e-s.0r6juujl39pe6.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
  ])
  expect(response.headers.get("set-cookie")).toBe("session=kept; HttpOnly")
})

it("hints only the fonts, whose files keep their names across deploys, because Cloudflare replays a page's last Link header as Early Hints after the next deploy", async () => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))

  const response = await worker.fetch(new Request("https://localhost/docs"), env)

  expect(
    response.headers
      .get("link")
      ?.split(", ")
      .every((link) => link.startsWith("</fonts/")),
  ).toBe(true)
})

it.each([
  ["/pl-PL/docs", "7178b3e590c64307-s.p.21jp631_3pja2.woff2"],
  ["/uk-UA/docs", "8a480f0b521d4e75-s.1qq4vpdcun5oj.woff2"],
])("preloads the additional font subset matching %s", async (pathname, font) => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))

  const response = await worker.fetch(new Request(`https://localhost${pathname}`), env)

  expect(response.headers.get("link")?.split(", ")).toEqual([
    '</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
    '</fonts/797e433ab948586e-s.0r6juujl39pe6.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
    `</fonts/${font}>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous`,
  ])
  expect(response.headers.get("set-cookie")).toContain("Secure")
})

it.each(["/api/example", "/_serverFn/example"])("does not attach document preloads to %s even for HTML responses", async (pathname) => {
  const html = new Response("<html>API response</html>", { headers: { "Content-Type": "text/html" } })
  fetchHandler.mockResolvedValueOnce(html)

  const response = await worker.fetch(new Request(`https://localhost${pathname}`), env)

  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("<html>API response</html>")
  expect(response.headers.get("link")).toBeNull()
})

it.each([HTTP_STATUS.NOT_FOUND, HTTP_STATUS.INTERNAL_SERVER_ERROR])(
  "does not attach document preloads to rendered HTML errors with status %s",
  async (status) => {
    const html = new Response("<html>Error</html>", { headers: { "Content-Type": "text/html" }, status })
    fetchHandler.mockResolvedValueOnce(html)

    const response = await worker.fetch(new Request("https://localhost/missing"), env)

    expect(response.status).toBe(status)
    expect(await response.text()).toBe("<html>Error</html>")
    expect(response.headers.get("link")).toBeNull()
  },
)

it("sends a form posted to a prerendered page before it hydrated back to the page, so the post reaches no renderer", async () => {
  const assets = vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())
  const request = new Request("http://localhost/pl-PL/newsletter?source=footer", {
    body: new URLSearchParams({ email: "reader@example.test" }),
    method: HTTP_METHOD.POST,
  })

  const response = await worker.fetch(request, env)

  expect(response.status).toBe(HTTP_STATUS.SEE_OTHER)
  expect(response.headers.get("location")).toBe(request.url)
  expect(assets.mock.calls[0]?.[0]).toMatchObject({ method: HTTP_METHOD.GET })
  expect(fetchHandler).not.toHaveBeenCalled()
})

it.each(["HEAD", "POST"])("preserves %s requests when no prerendered document applies", async (method) => {
  const response = await worker.fetch(new Request("http://localhost/docs", { method }), env)
  expect(await response.text()).toBe("rendered")
  expect(fetchHandler).toHaveBeenCalledOnce()
})

it.each([
  {
    answer: "a redirect to the file's canonical path",
    body: "asset",
    contentType: "text/html",
    location: "/docs/index.html",
    status: HTTP_STATUS.TEMPORARY_REDIRECT,
  },
  { answer: "a failure", body: "asset", contentType: "text/html", location: null, status: HTTP_STATUS.SERVICE_UNAVAILABLE },
  { answer: "a file the browser is said to hold", body: null, contentType: "text/html", location: null, status: HTTP_STATUS.NOT_MODIFIED },
  { answer: "a file that is no HTML", body: "asset", contentType: "image/png", location: null, status: HTTP_STATUS.OK },
  { answer: "a file of no type", body: "asset", contentType: null, location: null, status: HTTP_STATUS.OK },
])("renders the page through TanStack Start when the static files answer with $answer", async ({ body, contentType, location, status }) => {
  const asset = new Response(body, { status })
  asset.headers.delete("Content-Type")
  for (const [name, value] of Object.entries({ "Content-Type": contentType, Location: location })) {
    if (value !== null) {
      asset.headers.set(name, value)
    }
  }

  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(asset)
  const request = new Request("http://localhost/docs", { headers: { [COUNTRY_HEADER]: "PL" } })

  const response = await worker.fetch(request, env)

  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(response.headers.get("location")).toBeNull()
  expect(await response.text()).toBe("rendered")
  expect(fetchHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
})

const runElementHandler = async ({ element, selector }: { readonly element: object; readonly selector: string }): Promise<void> => {
  const handlers = new Map(rewriteHandlers.mock.calls).get(selector)
  if (!handlers?.element) {
    throw new Error(`The Worker registered no ${selector} element handler`)
  }

  await Reflect.apply(handlers.element.bind(handlers), handlers, [element])
}

it.each([
  { pathname: "/docs", price: "$174", source: "prerendered" },
  { pathname: "/pl-PL/docs", price: "174 USD", source: "prerendered" },
  { pathname: "/de-DE/auth/sign-in", price: "174 $", source: "rendered" },
])("fills the regional tier prices on $source HTML at $pathname in the locale of the page", async ({ pathname, price, source }) => {
  await refreshPriceSnapshot()
  const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } })
  if (source === "prerendered") {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(html)
    transformPage.mockImplementationOnce((page) => page)
  } else {
    fetchHandler.mockResolvedValueOnce(html)
  }

  transformPage.mockImplementationOnce(() => new Response("regional page"))

  const response = await worker.fetch(new Request(`http://localhost${pathname}`, { headers: { [COUNTRY_HEADER]: "PL" } }), env)
  const setAttribute = vi.fn<(name: string, value: string) => void>()
  await runElementHandler({ element: { setAttribute }, selector: "body" })
  const setInnerContent = vi.fn<(text: string) => void>()
  await runElementHandler({
    element: { getAttribute: () => LICENSE_TIER.CORE, setInnerContent },
    selector: `[${TIER_PRICE_SLOT.REGIONAL_PRICE}]`,
  })

  expect(await response.text()).toBe("regional page")
  expect(transformPage.mock.calls.at(-1)?.[0].headers.get("link")).toContain(
    "</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload",
  )
  expect(setAttribute.mock.calls.map(([name]) => name)).toStrictEqual([TIER_PRICE_SLOT.STAMP, PPP_ATTRIBUTE])
  expect(setInnerContent.mock.calls.map(([text]) => text.replaceAll(/\s/gu, " "))).toStrictEqual([price])
  expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
})

it("writes the star count into every document in the locale of the page", async () => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))
  transformPage.mockImplementation((page) => page)

  await worker.fetch(new Request("http://localhost/pl-PL/docs"), env)

  expect(starCountRewrite.mock.calls.map(([, context]) => context.locale)).toStrictEqual(["pl-PL"])
})

it.each([
  { path: "/docs", source: "prerendered" },
  { path: "/docs", source: "rendered" },
  { path: ROUTES.APP.LICENSE, source: "rendered" },
])(
  "marks $source HTML of $path for a request that carries the session cookie, and tells the browser not to store it",
  async ({ path, source }) => {
    const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html", Vary: "Accept-Encoding" } })
    if (source === "prerendered") {
      vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(html)
      transformPage.mockImplementationOnce((page) => page)
    } else {
      fetchHandler.mockResolvedValueOnce(html)
    }

    transformPage.mockImplementationOnce((page) => new Response("marked page", page))
    const [sessionCookie] = SESSION_COOKIE_NAMES

    const response = await worker.fetch(new Request(`http://localhost${path}`, { headers: { Cookie: `${sessionCookie}=token` } }), env)
    const setAttribute = vi.fn()
    await runElementHandler({ element: { setAttribute }, selector: "html" })

    expect(await response.text()).toBe("marked page")
    expect(setAttribute).toHaveBeenCalledExactlyOnceWith(SESSION_ATTRIBUTE, "")
    expect(headersNamed({ names: ["Cache-Control", "Vary"], response })).toStrictEqual({
      "Cache-Control": CACHE_CONTROL.PRIVATE,
      Vary: "Accept-Encoding, Cookie",
    })
  },
)

it("leaves the HTML of a request without the session cookie unmarked, and still varies it by cookie", async () => {
  vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))

  const response = await worker.fetch(new Request("http://localhost/docs"), env)

  expect(await response.text()).toBe("<html>Page</html>")
  expect(rewriteHandlers).not.toHaveBeenCalledWith("html", expect.anything())
  expect(headersNamed({ names: ["Cache-Control", "Vary"], response })).toStrictEqual({
    "Cache-Control": CACHE_CONTROL.REVALIDATE,
    Vary: "Cookie",
  })
})

it("serves a course cover itself, without the locale middleware or TanStack Start", async () => {
  createEdgeCache()
  const cover = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp"
  await env.MEDIA.put(cover, "RIFF")

  const response = await worker.fetch(
    new Request(`https://localhost${MEDIA_PATH_PREFIX}/${cover}`, { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }),
    env,
  )

  expect(COURSE_COVER_PATH_PREFIX.startsWith(`${MEDIA_PATH_PREFIX}/`)).toBe(true)
  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("RIFF")
  expect(response.headers.get("content-type")).toBe("image/webp")
  expect(response.headers.get("set-cookie")).toBeNull()
  expect(headersNamed({ names: Object.keys(HTTPS_SECURITY_HEADERS), response })).toStrictEqual(HTTPS_SECURITY_HEADERS)
  expect(fetchHandler).not.toHaveBeenCalled()
})

it.each([ROUTES.SITEMAPS.COURSES, ROUTES.SITEMAPS.INDEX])(
  "writes %s itself, without the locale middleware or TanStack Start",
  async (path) => {
    const response = await worker.fetch(new Request(`https://localhost${path}`, { method: "HEAD" }), env)

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(response.headers.get("content-type")).toBe(SITEMAP_CONTENT_TYPE)
    expect(response.headers.get("set-cookie")).toBeNull()
    expect(fetchHandler).not.toHaveBeenCalled()
  },
)

it("serves the business logo itself, before the courses' media handler", async () => {
  createEdgeCache()
  const logo = "logos/0195a2b4-6c8d-7e9f-8a0b-00000000b0b0.png"
  await env.MEDIA.put(logo, "PNG")

  const response = await worker.fetch(new Request(`https://localhost${MEDIA_PATH_PREFIX}/${logo}`), env)

  expect(BUSINESS_LOGO_PATH_PREFIX.startsWith(`${MEDIA_PATH_PREFIX}/`)).toBe(true)
  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("PNG")
  expect(response.headers.get("content-type")).toBe("image/png")
  expect(headersNamed({ names: Object.keys(HTTPS_SECURITY_HEADERS), response })).toStrictEqual(HTTPS_SECURITY_HEADERS)
  expect(fetchHandler).not.toHaveBeenCalled()
})

it("streams signed media itself, without the locale middleware or TanStack Start", async () => {
  createEdgeCache()
  const { createPlayback } = await import("~/src/modules/video/video.playback")
  const videoId = "0195a2b4-6c8d-7e9f-8a0b-1c2d3e4f5a6b"
  await env.MEDIA.put(`videos/${videoId}/master.m3u8`, "#EXTM3U\n")
  const { src } = await createPlayback({ now: Date.now(), secret: env.AUTH_SECRET, video: { captionLocales: [], id: videoId } })

  const response = await worker.fetch(new Request(`https://localhost${src}`, { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }), env)

  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("#EXTM3U\n")
  expect(response.headers.get("set-cookie")).toBeNull()
  expect(response.headers.get("x-content-type-options")).toBe("nosniff")
  expect(fetchHandler).not.toHaveBeenCalled()
})

it("serves a signed lesson download itself, without the locale middleware or TanStack Start", async () => {
  const { signDownload } = await import("~/src/modules/lesson-attachment/lesson-attachment.download")
  const { attachmentObjectKey } = await import("~/src/modules/lesson-attachment/lesson-attachment.files")
  const attachmentId = "0195a2b4-6c8d-7e9f-8a0b-00000000a0a1"
  const objectKey = attachmentObjectKey({ attachmentId, fileName: "notes.md" })
  await env.MEDIA.put(objectKey, "# Notes\n")
  const path = await signDownload({ attachmentId, now: Date.now(), objectKey, secret: env.AUTH_SECRET })

  const response = await worker.fetch(new Request(`https://localhost${path}`, { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }), env)

  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("# Notes\n")
  expect(response.headers.get("content-disposition")).toBe('attachment; filename="notes.md"')
  expect(response.headers.get("x-content-type-options")).toBe("nosniff")
  expect(fetchHandler).not.toHaveBeenCalled()
})

it("streams a signed template bundle itself, without the locale middleware or TanStack Start", async () => {
  const version = "0.1.0"
  await env.BUNDLES.put(bundleObjectKey(version), "archive")
  const { url } = await signBundle({ host: "localhost", now: Date.now(), secret: env.AUTH_SECRET, version })

  const response = await worker.fetch(new Request(url, { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }), env)

  expect(new URL(url).pathname.startsWith(`${BUNDLE_PATH_PREFIX}/`)).toBe(true)
  expect(response.status).toBe(HTTP_STATUS.OK)
  expect(await response.text()).toBe("archive")
  expect(response.headers.get("set-cookie")).toBeNull()
  expect(response.headers.get("x-content-type-options")).toBe("nosniff")
  expect(fetchHandler).not.toHaveBeenCalled()
})

it.each(["prerendered", "rendered"])(
  "counts a browser's navigation to %s HTML once, after the response, with the counter it loads then",
  async (source) => {
    const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } })
    if (source === "prerendered") {
      vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(html)
    } else {
      fetchHandler.mockResolvedValueOnce(html)
    }

    const navigation = { [FETCH_METADATA.DEST]: "document", [FETCH_METADATA.MODE]: "navigate", [FETCH_METADATA.SITE]: FETCH_SITE.NONE }

    const response = await worker.fetch(new Request("http://localhost/pl-PL/auth/sign-in", { headers: navigation }), env)
    await flushWaitUntil()

    expect(response.status).toBe(HTTP_STATUS.OK)
    expect(takeAnalyticsDataPoints().map(({ blobs }) => blobs?.slice(0, 3))).toStrictEqual([["localhost", ROUTES.AUTH.SIGN_IN, "pl-PL"]])
  },
)

it.each(Object.values(ENVIRONMENT))("delegates request observability to Cloudflare in %s: logs, sampled traces and Issues", (mode) => {
  expect(readWorker(mode).observability).toStrictEqual({
    enabled: true,
    issues: { enabled: true },
    traces: { enabled: true, headSamplingRate: 0.1 },
  })
})

const RAISED_CORE_AMOUNT = 29_900

const scheduledEvent = (cron: string): ScheduledController => ({ cron, noRetry: vi.fn<() => void>(), scheduledTime: Date.now() })

it("refreshes the star count on the schedule that cloudflare.config.ts gives it, and on no other", async () => {
  starCountRefresh.mockReset().mockResolvedValue()

  await worker.scheduled(scheduledEvent(STAR_COUNT_REFRESH_SCHEDULE))
  expect(starCountRefresh).toHaveBeenCalledOnce()

  await worker.scheduled(scheduledEvent("*/5 * * * *"))
  expect(starCountRefresh).toHaveBeenCalledOnce()
  expect(readWorker(ENVIRONMENT.PRODUCTION).triggers).toStrictEqual([{ schedule: STAR_COUNT_REFRESH_SCHEDULE, type: "scheduled" }])
})

it("refreshes the Polar price snapshot on the star count's schedule, and on no other", async () => {
  const productId = POLAR_PRODUCT_IDS[LICENSE_TIER.CORE]
  const storedAmount = async () => {
    const snapshot = await readPriceSnapshot()

    return snapshot?.products.find(({ id }) => id === productId)?.amount
  }
  const stored = await refreshPriceSnapshot()
  setPolarProductPrice({ amount: RAISED_CORE_AMOUNT, productId })

  await worker.scheduled(scheduledEvent("*/5 * * * *"))
  expect(await storedAmount()).toBe(stored.products.find(({ id }) => id === productId)?.amount)

  await worker.scheduled(scheduledEvent(STAR_COUNT_REFRESH_SCHEDULE))
  expect(await storedAmount()).toBe(RAISED_CORE_AMOUNT)
})
