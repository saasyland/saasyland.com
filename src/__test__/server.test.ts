import { env } from "cloudflare:workers"

import { type MockInstance, beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { documentPolicy } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { POLAR_SERVER, polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { LICENSE } from "~/src/modules/license/license.constants"
import { SESSION } from "~/src/modules/session/session.constants"

import { present } from "~/src/lib/testing/lib/present"
import { runElementHandler } from "~/src/lib/testing/lib/run-element-handler"
import { flushWaitUntil, takeAnalyticsDataPoints } from "~/src/lib/testing/mocks/cloudflare"

import { ROUTES } from "~/src/routes"
import worker from "~/src/server"

const startHandler = vi.hoisted(() => vi.fn<(request: Request, options?: { context?: { nonce?: string } }) => Promise<Response>>())

const rewriteHandlers = vi.hoisted(() => vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>())
const transformPage = vi.hoisted(() => vi.fn<(page: Response) => Response>())
const starCountRewrite = vi.hoisted(() =>
  vi.fn<(document: { readonly locale: string; readonly page: Response }) => Response>(({ page }) => page),
)

class TestHTMLRewriter implements HTMLRewriter {
  public readonly transform = transformPage

  public on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  public onDocument(): this {
    return this
  }
}

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  createStartHandler: () => startHandler,
}))

vi.mock(import("~/src/integrations/github/github.rewrite"), () => ({ rewriteStarCount: starCountRewrite }))

beforeEach(() => {
  vi.stubEnv("DEV", false)
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
  rewriteHandlers.mockReset()
  transformPage.mockReset()
  transformPage.mockImplementation((page) => page)
  startHandler.mockReset()
  startHandler.mockResolvedValue(new Response("rendered", { headers: { "Set-Cookie": "session=kept" } }))
})

const headersNamed = ({
  names,
  response,
}: {
  readonly names: readonly string[]
  readonly response: Response
}): Record<string, string | null> => Object.fromEntries(names.map((name) => [name, response.headers.get(name)]))

const POLICY_HEADER = SECURITY.HEADER.CONTENT_SECURITY_POLICY

const { [POLICY_HEADER]: BASE_POLICY, ...OTHER_SECURITY_HEADERS } = SECURITY.HEADERS

const renderedNonce = (call: number): string => {
  const [, options] = startHandler.mock.calls[call] ?? []

  return options?.context?.nonce ?? ""
}

describe("the policy of a rendered page", () => {
  it.each([
    { kind: "page", url: "http://localhost/" },
    { kind: "API", url: "http://localhost/api/auth/session" },
    { kind: "locale redirect", url: "http://localhost/pl/docs" },
  ])("sends the security headers with a $kind response", async ({ url }) => {
    const response = await worker.fetch(new Request(url))

    expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
    expect(response.headers.get(POLICY_HEADER)?.split("; ")).toStrictEqual(expect.arrayContaining(BASE_POLICY.split("; ")))
  })

  it("gives every page the Worker renders a script policy with a nonce of its own, and hands that nonce to TanStack Start", async () => {
    const first = await worker.fetch(new Request("http://localhost/auth/sign-in"))
    const second = await worker.fetch(new Request("http://localhost/auth/sign-in"))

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
})

const FRAME_OPTIONS_HEADER = SECURITY.HEADER.FRAME_OPTIONS

describe("the policy of the landing preview", () => {
  it.each([ROUTES.PREVIEW.LANDING, `/pl-PL${ROUTES.PREVIEW.LANDING}`])(
    "lets only the site itself frame the landing preview at %s, and nothing frame any other page",
    async (path) => {
      const preview = await worker.fetch(new Request(`http://localhost${path}`))
      const page = await worker.fetch(new Request("http://localhost/auth/sign-in"))

      expect(preview.headers.get(POLICY_HEADER)).toBe(
        documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: renderedNonce(0) }).replace(
          SECURITY.CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
          SECURITY.SELF_FRAMING.FRAME_ANCESTORS,
        ),
      )
      expect(preview.headers.get(FRAME_OPTIONS_HEADER)).toBe(SECURITY.SELF_FRAMING.FRAME_OPTIONS)
      expect(page.headers.get(POLICY_HEADER)).toContain(SECURITY.CONTENT_SECURITY_POLICY.FRAME_ANCESTORS)
      expect(page.headers.get(FRAME_OPTIONS_HEADER)).toBe(SECURITY.HEADERS[FRAME_OPTIONS_HEADER])
    },
  )
})

const configurePolarServer = (server: string): void => {
  const configured = env.POLAR_SERVER
  env.POLAR_SERVER = server
  onTestFinished(() => {
    env.POLAR_SERVER = configured
  })
}

describe("the policy of a deployment", () => {
  it.each([
    { origin: "https://polar.sh", server: POLAR_SERVER.PRODUCTION },
    { origin: "https://sandbox.polar.sh", server: POLAR_SERVER.SANDBOX },
  ])("lets a page of a Worker on the Polar $server server frame only that server's checkout", async ({ origin, server }) => {
    configurePolarServer(server)

    const response = await worker.fetch(new Request("http://localhost/app/license"))

    expect(response.headers.get(POLICY_HEADER)).toContain(`; frame-src ${origin};`)
  })

  it("answers a server error and logs it when POLAR_SERVER names no Polar server, instead of letting a page frame an unknown origin", async () => {
    configurePolarServer("staging")
    const failure = vi.spyOn(console, "error").mockReturnValue()

    const response = await worker.fetch(new Request("http://localhost/app/license"))

    expect(response.status).toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
    expect(response.headers.get(POLICY_HEADER)).not.toContain("frame-src")
    expect(failure).toHaveBeenCalledOnce()
  })

  it("renders pages on the dev server under the base policy, because Vite's own inline scripts carry no nonce", async () => {
    vi.stubEnv("DEV", true)
    const request = new Request("http://localhost/auth/sign-in")

    const response = await worker.fetch(request)

    expect(response.headers.get(POLICY_HEADER)).toBe(BASE_POLICY)
    expect(startHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
  })
})

const prerenderedPage = (): Response =>
  new Response("<html>Page</html>", {
    headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Content-Type": "text/html", ETag: '"page"' },
  })

const respondWith = {
  prerendered: (page: Response): void => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(page)
  },

  rendered: (page: Response): void => {
    startHandler.mockResolvedValueOnce(page)
  },
}

const respondBeforeLastRewrite = {
  prerendered: (page: Response): void => {
    respondWith.prerendered(page)
    transformPage.mockImplementationOnce((stamped) => stamped)
  },

  rendered: respondWith.rendered,
}

const nonceOnScripts = async (): Promise<[name: string, value: string][]> => {
  const setAttribute = vi.fn<(name: string, value: string) => void>()
  await runElementHandler({
    element: { setAttribute },
    registered: rewriteHandlers.mock.calls,
    selector: `script:not([type="${HTTP.CONTENT_TYPE.LD_JSON}"])`,
  })

  return setAttribute.mock.calls
}

const policyNonce = (response: Response): string =>
  /'nonce-(?<nonce>[\da-f]{32})'/u.exec(response.headers.get(POLICY_HEADER) ?? "")?.groups?.["nonce"] ?? ""

describe("the policy of a prerendered page", () => {
  it("gives every prerendered page a nonce of its own in the header, and on the scripts of its HTML, as Cloudflare's edge needs", async () => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage()).mockResolvedValueOnce(prerenderedPage())

    const first = await worker.fetch(new Request("http://localhost/docs"))
    const firstScripts = await nonceOnScripts()
    rewriteHandlers.mockClear()
    const second = await worker.fetch(new Request("http://localhost/docs"))

    expect(first.headers.get(POLICY_HEADER)).toBe(
      documentPolicy({ frameSources: [polarCheckoutOrigin(env.POLAR_SERVER)], nonce: policyNonce(first) }),
    )
    expect(policyNonce(second)).not.toBe(policyNonce(first))
    expect(firstScripts).toStrictEqual([["nonce", policyNonce(first)]])
    await expect(nonceOnScripts()).resolves.toStrictEqual([["nonce", policyNonce(second)]])
    expect(startHandler).not.toHaveBeenCalled()
  })

  it.each(["prerendered", "rendered"] as const)(
    "keeps no validator on %s HTML and makes it private, so no cached copy is reused with another response's nonce",
    async (source) => {
      respondWith[source](prerenderedPage())

      const response = await worker.fetch(new Request("http://localhost/docs"))

      expect(headersNamed({ names: ["cache-control", "content-length", "etag", "last-modified"], response })).toStrictEqual({
        "cache-control": HTTP.CACHE_CONTROL.REVALIDATE,
        "content-length": null,
        etag: null,
        "last-modified": null,
      })
    },
  )

  it.each([
    { kind: "locale redirect", url: "http://localhost/pl/docs" },
    { kind: "file of the build", url: `http://localhost${STATIC_FILES.PATH_PREFIX.BUILD}app.js` },
  ])("keeps a $kind on the base policy and rewrites nothing", async ({ url }) => {
    const response = await worker.fetch(new Request(url))

    expect(response.headers.get(POLICY_HEADER)).toBe(BASE_POLICY)
    expect(rewriteHandlers).not.toHaveBeenCalled()
    expect(startHandler).not.toHaveBeenCalled()
  })
})

describe("the security headers", () => {
  it("replaces a security header that an asset rule or the response already set, so the Worker's set is the only one", async () => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(
      new Response("font", { headers: { "Content-Security-Policy": "default-src *", "X-Frame-Options": "SAMEORIGIN" } }),
    )

    const response = await worker.fetch(new Request("http://localhost/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2"))

    expect(headersNamed({ names: Object.keys(SECURITY.HEADERS), response })).toStrictEqual(SECURITY.HEADERS)
  })

  it("asks browsers to keep using HTTPS only on HTTPS responses", async () => {
    const secure = await worker.fetch(new Request("https://example.com/"))
    const local = await worker.fetch(new Request("http://localhost/"))

    expect(headersNamed({ names: Object.keys(SECURITY.HTTPS_HEADERS), response: secure })).toStrictEqual(SECURITY.HTTPS_HEADERS)
    expect(local.headers.get("strict-transport-security")).toBeNull()
  })

  it("sends the directives that the preload list of browsers requires", async () => {
    const response = await worker.fetch(new Request("https://example.com/"))

    expect(response.headers.get("strict-transport-security")).toBe("max-age=63072000; includeSubDomains; preload")
  })

  it.each([
    ["/pl/docs", "/pl-PL/docs"],
    ["/docs/", "/docs"],
  ])("canonicalizes %s to %s before asking the static files or rendering", async (path, canonical) => {
    const assets = vi.spyOn(env.ASSETS, "fetch")

    const response = await worker.fetch(new Request(`http://localhost${path}?search=one`))

    expect(response.status).toBe(HTTP.STATUS.PERMANENT_REDIRECT)
    expect(response.headers.get("location")).toBe(`http://localhost${canonical}?search=one`)
    expect(response.headers.get("link")).toBeNull()
    expect(assets).not.toHaveBeenCalled()
    expect(startHandler).not.toHaveBeenCalled()
  })
})

describe("a request that reaches the app", () => {
  it("sends a request for a page that moved to its successor before locale handling and rendering", async () => {
    const response = await worker.fetch(new Request("http://localhost/pl/signup?ref=old"))

    expect(response.status).toBe(HTTP.STATUS.MOVED_PERMANENTLY)
    expect(response.headers.get("location")).toBe(`http://localhost/pl-PL${ROUTES.AUTH.SIGN_UP}?ref=old`)
    expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
    expect(startHandler).not.toHaveBeenCalled()
  })

  it("renders a page without a prerendered asset through TanStack Start", async () => {
    const request = new Request("http://localhost/")
    const response = await worker.fetch(request)

    await expect(response.text()).resolves.toBe("rendered")
    expect(startHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
  })

  it("sets the document locale without discarding authentication cookies", async () => {
    const response = await worker.fetch(new Request("http://localhost/pl-PL/docs"))

    expect(response.headers.get("set-cookie")).toContain(`${I18N.COOKIE_NAME}=pl-PL`)
    expect(response.headers.get("set-cookie")).toContain("session=kept")
    await expect(response.text()).resolves.toBe("rendered")
  })

  it("leaves API requests and their cookies to the handler", async () => {
    const response = await worker.fetch(
      new Request("http://localhost/api/auth/session", { headers: { cookie: `${I18N.COOKIE_NAME}=pl-PL` } }),
    )

    expect(response.headers.get("set-cookie")).toBe("session=kept")
  })
})

const askedOfStaticFiles = (assets: MockInstance<typeof env.ASSETS.fetch>): Request[] =>
  assets.mock.calls.map(([asked]) => new Request(asked))

describe("a request for a static file", () => {
  it.each([
    ["/", "/index.html"],
    ["/docs", "/docs/index.html"],
    ["/pl-PL/docs/getting-started?from=search", "/pl-PL/docs/getting-started/index.html?from=search"],
  ])("looks for the prerendered page of %s in the file the build wrote for it, %s", async (page, file) => {
    const assets = vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())

    const response = await worker.fetch(
      new Request(`http://localhost${page}`, { headers: { "accept-encoding": "br" }, method: HTTP.METHOD.HEAD }),
    )

    expect(response.status).toBe(HTTP.STATUS.OK)
    expect(askedOfStaticFiles(assets).map(({ headers, method, url }) => [method, url, headers.get("accept-encoding")])).toStrictEqual([
      [HTTP.METHOD.HEAD, `http://localhost${file}`, "br"],
    ])
    expect(startHandler).not.toHaveBeenCalled()
  })

  it.each(["/admin", "/pl-PL/app", "/docs/index.html", "/images/missing.png"])(
    "renders %s without asking the static files for it, because the build never prerenders it",
    async (pathname) => {
      const assets = vi.spyOn(env.ASSETS, "fetch")

      const response = await worker.fetch(new Request(`http://localhost${pathname}`))

      await expect(response.text()).resolves.toBe("rendered")
      expect(assets).not.toHaveBeenCalled()
    },
  )
})

const MISSING_FILES = STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => `${prefix}index-D6V8qOfL.js`)

describe("a build file that is missing", () => {
  it.each(MISSING_FILES)(
    "answers a request for %s, a file this version does not have, with a 404 that no browser or cache may keep",
    async (pathname) => {
      const request = new Request(`https://localhost${pathname}`)
      const assets = vi.spyOn(env.ASSETS, "fetch")

      const response = await worker.fetch(request)

      expect(assets).toHaveBeenCalledExactlyOnceWith(request)
      expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
      expect(response.headers.get("cache-control")).toBe(HTTP.CACHE_CONTROL.NO_STORE)
      expect(response.headers.get("content-type")).toBe(withUtf8Charset(HTTP.CONTENT_TYPE.PLAIN_TEXT))
      await expect(response.text()).resolves.toBe("")
      expect(headersNamed({ names: Object.keys({ ...SECURITY.HEADERS, ...SECURITY.HTTPS_HEADERS }), response })).toStrictEqual({
        ...SECURITY.HEADERS,
        ...SECURITY.HTTPS_HEADERS,
      })
      expect(startHandler).not.toHaveBeenCalled()
    },
  )

  it("drops the caching that the static files' header rules give a missing file's address, a year as if the file existed", async () => {
    const [pathname = ""] = MISSING_FILES
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(
      new Response("", { headers: { "Cache-Control": HTTP.CACHE_CONTROL.IMMUTABLE }, status: HTTP.STATUS.NOT_FOUND }),
    )

    const response = await worker.fetch(new Request(`http://localhost${pathname}`))

    expect(response.headers.get("cache-control")).toBe(HTTP.CACHE_CONTROL.NO_STORE)
  })

  it.each(MISSING_FILES)(
    "hands on %s unchanged when the static files have it, with the caching their header rules give it",
    async (pathname) => {
      const file = new Response("file", {
        headers: { "Cache-Control": HTTP.CACHE_CONTROL.IMMUTABLE, "Content-Type": "text/javascript" },
      })
      vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(file)

      const response = await worker.fetch(new Request(`http://localhost${pathname}`))

      expect(response.status).toBe(HTTP.STATUS.OK)
      expect(response.body).toBe(file.body)
      expect(headersNamed({ names: ["cache-control", "content-type"], response })).toStrictEqual({
        "cache-control": HTTP.CACHE_CONTROL.IMMUTABLE,
        "content-type": "text/javascript",
      })
      expect(startHandler).not.toHaveBeenCalled()
    },
  )
})

describe("a prerendered page", () => {
  it("serves prerendered HTML through the locale middleware without rerendering", async () => {
    const assets = vi
      .spyOn(env.ASSETS, "fetch")
      .mockResolvedValueOnce(new Response("static Polish page", { headers: { "Content-Type": "text/html" } }))
    const response = await worker.fetch(new Request("http://localhost/pl-PL/docs"))

    await expect(response.text()).resolves.toBe("static Polish page")
    expect(response.headers.get("set-cookie")).toContain(`${I18N.COOKIE_NAME}=pl-PL`)
    expect(startHandler).not.toHaveBeenCalled()

    assets.mockRestore()
  })

  it.each(["prerendered", "rendered"] as const)("names UTF-8 as the encoding of %s HTML served as bare text/html", async (source) => {
    respondWith[source](prerenderedPage())

    const response = await worker.fetch(new Request("https://localhost/docs"))

    expect(response.headers.get("content-type")).toBe(withUtf8Charset(HTTP.CONTENT_TYPE.HTML))
  })
})

describe("the font hints", () => {
  it.each(["prerendered", "rendered"] as const)(
    "preloads the fonts for %s HTML, keeping the links and cookies the response set",
    async (source) => {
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
      respondWith[source](html)

      const response = await worker.fetch(new Request("https://localhost/docs"))

      expect(response.body).toBe(html.body)
      await expect(response.text()).resolves.toBe("<html>Page</html>")
      expect(response.headers.get("link")?.split(", ")).toStrictEqual([
        "</feed.xml>; rel=alternate",
        '</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
        '</fonts/797e433ab948586e-s.0r6juujl39pe6.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
      ])
      expect(response.headers.get("set-cookie")).toBe("session=kept; HttpOnly")
    },
  )

  it("hints only the fonts, whose files keep their names across deploys, because Cloudflare replays a page's last Link header as Early Hints after the next deploy", async () => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))

    const response = await worker.fetch(new Request("https://localhost/docs"))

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

    const response = await worker.fetch(new Request(`https://localhost${pathname}`))

    expect(response.headers.get("link")?.split(", ")).toStrictEqual([
      '</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
      '</fonts/797e433ab948586e-s.0r6juujl39pe6.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous',
      `</fonts/${font}>; rel=preload; as=font; type="font/woff2"; crossorigin=anonymous`,
    ])
    expect(response.headers.get("set-cookie")).toContain("Secure")
  })

  it.each(["/api/example", "/_serverFn/example"])("does not attach document preloads to %s even for HTML responses", async (pathname) => {
    const html = new Response("<html>API response</html>", { headers: { "Content-Type": "text/html" } })
    startHandler.mockResolvedValueOnce(html)

    const response = await worker.fetch(new Request(`https://localhost${pathname}`))

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(response.text()).resolves.toBe("<html>API response</html>")
    expect(response.headers.get("link")).toBeNull()
  })

  it.each([HTTP.STATUS.NOT_FOUND, HTTP.STATUS.INTERNAL_SERVER_ERROR])(
    "does not attach document preloads to rendered HTML errors with status %s",
    async (status) => {
      const html = new Response("<html>Error</html>", { headers: { "Content-Type": "text/html" }, status })
      startHandler.mockResolvedValueOnce(html)

      const response = await worker.fetch(new Request("https://localhost/missing"))

      expect(response.status).toBe(status)
      await expect(response.text()).resolves.toBe("<html>Error</html>")
      expect(response.headers.get("link")).toBeNull()
    },
  )
})

describe("a request that is not a read", () => {
  it("sends a form posted to a prerendered page before it hydrated back to the page, so the post reaches no renderer", async () => {
    const assets = vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(prerenderedPage())
    const request = new Request("http://localhost/pl-PL/docs?source=footer", {
      body: new URLSearchParams({ email: "reader@example.test" }),
      method: HTTP.METHOD.POST,
    })

    const response = await worker.fetch(request)
    const [assetRequest] = present(assets.mock.lastCall)

    expect(response.status).toBe(HTTP.STATUS.SEE_OTHER)
    expect(response.headers.get("location")).toBe(request.url)
    expect(assetRequest).toMatchObject({ method: HTTP.METHOD.GET })
    expect(startHandler).not.toHaveBeenCalled()
  })

  it.each([HTTP.METHOD.HEAD, HTTP.METHOD.POST])("preserves %s requests when no prerendered document applies", async (method) => {
    const response = await worker.fetch(new Request("http://localhost/docs", { method }))

    await expect(response.text()).resolves.toBe("rendered")
    expect(startHandler).toHaveBeenCalledOnce()
  })
})

const ASSET = new TextEncoder().encode("asset")

describe("a file among the static files", () => {
  it.each([
    {
      answer: "a redirect to the file's canonical path",
      body: ASSET,
      headers: new Headers({ "Content-Type": "text/html", Location: "/docs/index.html" }),
      status: HTTP.STATUS.TEMPORARY_REDIRECT,
    },
    { answer: "a failure", body: ASSET, headers: new Headers({ "Content-Type": "text/html" }), status: HTTP.STATUS.SERVICE_UNAVAILABLE },
    {
      answer: "a file the browser is said to hold",
      body: null,
      headers: new Headers({ "Content-Type": "text/html" }),
      status: HTTP.STATUS.NOT_MODIFIED,
    },
    { answer: "a file that is no HTML", body: ASSET, headers: new Headers({ "Content-Type": "image/png" }), status: HTTP.STATUS.OK },
    { answer: "a file of no type", body: ASSET, headers: new Headers(), status: HTTP.STATUS.OK },
  ])("renders the page through TanStack Start when the static files answer with $answer", async ({ body, headers, status }) => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response(body, { headers, status }))
    const request = new Request("http://localhost/docs", { headers: { [HTTP.HEADER.COUNTRY]: "PL" } })

    const response = await worker.fetch(request)

    expect(response.status).toBe(HTTP.STATUS.OK)
    expect(response.headers.get("location")).toBeNull()
    await expect(response.text()).resolves.toBe("rendered")
    expect(startHandler).toHaveBeenCalledExactlyOnceWith(request, { context: { nonce: renderedNonce(0) } })
  })
})

describe("the values the Worker writes into a page", () => {
  it.each([
    { pathname: "/docs", price: "$174", source: "prerendered" },
    { pathname: "/pl-PL/docs", price: "174 USD", source: "prerendered" },
    { pathname: "/de-DE/auth/sign-in", price: "174 $", source: "rendered" },
  ] as const)(
    "fills the regional tier prices on $source HTML at $pathname in the locale of the page",
    async ({ pathname, price, source }) => {
      await refreshPriceSnapshot()
      const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } })
      respondBeforeLastRewrite[source](html)
      transformPage.mockReturnValueOnce(new Response("regional page"))

      const response = await worker.fetch(new Request(`http://localhost${pathname}`, { headers: { [HTTP.HEADER.COUNTRY]: "PL" } }))
      const setAttribute = vi.fn<(name: string, value: string) => void>()
      await runElementHandler({ element: { setAttribute }, registered: rewriteHandlers.mock.calls, selector: "body" })
      const setInnerContent = vi.fn<(text: string) => void>()
      await runElementHandler({
        element: { getAttribute: () => LICENSE.TIER.CORE, setInnerContent },
        registered: rewriteHandlers.mock.calls,
        selector: `[${LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE}]`,
      })
      const [page] = present(transformPage.mock.lastCall)

      await expect(response.text()).resolves.toBe("regional page")
      expect(page.headers.get("link")).toContain("</fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2>; rel=preload")
      expect(setAttribute.mock.calls.map(([name]) => name)).toStrictEqual([LICENSE.TIER_PRICE_SLOT.STAMP, LICENSE.PPP.ATTRIBUTE])
      expect(setInnerContent.mock.calls.map(([text]) => text.replaceAll(/\s/gu, " "))).toStrictEqual([price])
      expect(headersNamed({ names: Object.keys(OTHER_SECURITY_HEADERS), response })).toStrictEqual(OTHER_SECURITY_HEADERS)
    },
  )

  it("writes the star count into every document in the locale of the page", async () => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))
    transformPage.mockImplementation((page) => page)

    await worker.fetch(new Request("http://localhost/pl-PL/docs"))

    expect(starCountRewrite.mock.calls.map(([{ locale }]) => locale)).toStrictEqual([I18N.SUPPORTED_LOCALE.PL_PL])
  })

  it.each([
    { path: "/docs", source: "prerendered" },
    { path: "/docs", source: "rendered" },
    { path: ROUTES.APP.LICENSE, source: "rendered" },
  ] as const)(
    "marks $source HTML of $path for a request that carries the session cookie, and tells the browser not to store it",
    async ({ path, source }) => {
      const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html", Vary: "Accept-Encoding" } })
      respondBeforeLastRewrite[source](html)
      transformPage.mockImplementationOnce((page) => new Response("marked page", page))
      const [sessionCookie] = SESSION.COOKIE_NAMES

      const response = await worker.fetch(new Request(`http://localhost${path}`, { headers: { Cookie: `${sessionCookie}=token` } }))
      const setAttribute = vi.fn<(name: string, value: string) => void>()
      await runElementHandler({ element: { setAttribute }, registered: rewriteHandlers.mock.calls, selector: "html" })

      await expect(response.text()).resolves.toBe("marked page")
      expect(setAttribute).toHaveBeenCalledExactlyOnceWith(SESSION.ATTRIBUTE, "")
      expect(headersNamed({ names: ["Cache-Control", "Vary"], response })).toStrictEqual({
        "Cache-Control": HTTP.CACHE_CONTROL.PRIVATE,
        Vary: "Accept-Encoding, Cookie",
      })
    },
  )

  it("leaves the HTML of a request without the session cookie unmarked, and still varies it by cookie", async () => {
    vi.spyOn(env.ASSETS, "fetch").mockResolvedValueOnce(new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } }))

    const response = await worker.fetch(new Request("http://localhost/docs"))

    await expect(response.text()).resolves.toBe("<html>Page</html>")
    expect(rewriteHandlers).not.toHaveBeenCalledWith("html", expect.anything())
    expect(headersNamed({ names: ["Cache-Control", "Vary"], response })).toStrictEqual({
      "Cache-Control": HTTP.CACHE_CONTROL.REVALIDATE,
      Vary: "Cookie",
    })
  })
})

describe("the traffic of the site", () => {
  it.each(["prerendered", "rendered"] as const)(
    "counts a browser's navigation to %s HTML once, after the response, with the counter it loads then",
    async (source) => {
      const html = new Response("<html>Page</html>", { headers: { "Content-Type": "text/html" } })
      respondWith[source](html)

      const navigation = {
        [HTTP.FETCH_METADATA.DEST]: "document",
        [HTTP.FETCH_METADATA.MODE]: "navigate",
        [HTTP.FETCH_METADATA.SITE]: HTTP.FETCH_SITE.NONE,
      }

      const response = await worker.fetch(new Request("http://localhost/pl-PL/docs", { headers: navigation }))
      await flushWaitUntil()

      expect(response.status).toBe(HTTP.STATUS.OK)
      expect(takeAnalyticsDataPoints().map(({ blobs }) => blobs?.slice(0, 3))).toStrictEqual([
        ["localhost", ROUTES.DOCS.INDEX, I18N.SUPPORTED_LOCALE.PL_PL],
      ])
    },
  )

  it.each(Object.values(ENVIRONMENT.NAME))(
    "delegates request observability to Cloudflare in %s: logs, sampled traces and Issues, without the query strings, which carry tokens",
    (mode) => {
      expect(readWorker(mode).observability).toStrictEqual({
        enabled: true,
        issues: { enabled: true },
        redactQueryString: true,
        traces: { enabled: true, headSamplingRate: 0.1 },
      })
    },
  )
})
