import { once } from "node:events"
import { Server } from "node:http"
import { join } from "node:path"
import { createLogger, createServer } from "vite-plus"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"
import * as zod from "zod"

import { devWarmup, moduleUrlsOf, originOf } from "~/src/platform/dev-warmup.vite"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { ROUTES } from "~/src/routes"

const CLIENT_ENTRY = "/@id/virtual:tanstack-start-dev-client-entry"
const PORT = 3000
const LOOPBACK = "127.0.0.1"
const CHUNK = "/src/chunk.ts"
const REFUSED = "connection refused"
const BAD_GATEWAY = { status: 502 }
const SOCKET = "vite.sock"

const startDevServer = async ({ socket }: { readonly socket: boolean }) => {
  const root = createContentDirectory({})
  const logger = createLogger("silent")
  const info = vi.spyOn(logger, "info")
  const warn = vi.spyOn(logger, "warn")
  const server = await createServer({
    configFile: false,
    customLogger: logger,
    plugins: [devWarmup()],
    root,
    server: { ws: false },
  })
  onTestFinished(async () => {
    await server.close()
  })
  const httpServer = zod.instanceof(Server).parse(server.httpServer)
  if (socket) {
    httpServer.listen(join(root, SOCKET))
  } else {
    httpServer.listen(0, LOOPBACK)
  }

  return { info, listening: once(httpServer, "listening"), warn }
}

describe("moduleUrlsOf", () => {
  it("lists the module scripts and module preloads of a page, whatever the order of their attributes", () => {
    const html = [
      `<link rel="modulepreload" href="${CLIENT_ENTRY}" fetchPriority="low"/>`,
      `<script type="module" async="" src="${CLIENT_ENTRY}"></script>`,
      `<script async src="/src/chunk.ts" type="module"></script>`,
    ].join("")

    expect(moduleUrlsOf(html)).toStrictEqual([CLIENT_ENTRY, CLIENT_ENTRY, "/src/chunk.ts"])
  })

  it("reads tags and attributes in any case, as HTML does", () => {
    expect(
      moduleUrlsOf(`<SCRIPT TYPE="MODULE" SRC="${CLIENT_ENTRY}"></SCRIPT><Link Rel="modulepreload" HREF="/src/chunk.ts"/>`),
    ).toStrictEqual([CLIENT_ENTRY, "/src/chunk.ts"])
  })

  it("leaves out stylesheets, classic scripts and inline scripts", () => {
    const html =
      '<link rel="stylesheet" href="/src/globals.css"/><script src="/theme.js"></script><script type="module">import "/x.ts"</script>'

    expect(moduleUrlsOf(html)).toStrictEqual([])
  })
})

describe("originOf", () => {
  it("puts an IPv6 address in brackets", () => {
    expect(originOf({ address: "::1", family: "IPv6", port: PORT })).toBe(`http://[::1]:${String(PORT)}`)
  })

  it("writes an IPv4 address as it is", () => {
    expect(originOf({ address: "127.0.0.1", family: "IPv4", port: PORT })).toBe(`http://127.0.0.1:${String(PORT)}`)
  })
})

describe("devWarmup", () => {
  it("runs only in the dev server", () => {
    expect(devWarmup()).toMatchObject({ apply: "serve", name: "saasyland:dev-warmup" })
  })

  it("loads the home page and every module it names as soon as the dev server listens, and logs how long that took", async () => {
    const requested: string[] = []
    vi.stubGlobal(
      "fetch",
      vi.fn<(url: URL) => Promise<Response>>((url) => {
        requested.push(url.pathname)

        return Promise.resolve(new Response(url.pathname === ROUTES.HOME ? `<script type="module" src="${CHUNK}"></script>` : ""))
      }),
    )
    const { info } = await startDevServer({ socket: false })

    await vi.waitFor(() => {
      expect(info).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^prepared ${ROUTES.HOME} in \\d+ ms$`, "u")), { timestamp: true })
    })
    expect(requested).toStrictEqual([ROUTES.HOME, CHUNK])
  })

  it.each([
    [new Error(REFUSED), REFUSED],
    [BAD_GATEWAY, JSON.stringify(BAD_GATEWAY)],
  ])("warns instead of failing when the home page cannot be loaded: %o", async (failure, reason) => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockRejectedValue(failure))
    const { warn } = await startDevServer({ socket: false })

    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith(`could not prepare ${ROUTES.HOME}: ${reason}`, { timestamp: true })
    })
  })

  it("warns when the home page answers with an error", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response("", BAD_GATEWAY)))
    const { warn } = await startDevServer({ socket: false })
    const reason: unknown = expect.stringContaining(`answered ${String(BAD_GATEWAY.status)}`)

    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledWith(reason, { timestamp: true })
    })
  })

  it("loads nothing when the server listens on a socket file, which has no origin to load from", async () => {
    const fetched = vi.fn<typeof fetch>()
    vi.stubGlobal("fetch", fetched)
    const { listening } = await startDevServer({ socket: true })

    await listening

    expect(fetched).not.toHaveBeenCalled()
  })
})
