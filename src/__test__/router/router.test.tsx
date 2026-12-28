import { renderToStaticMarkup, renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider, dehydrate, hydrate } from "@tanstack/react-query"
import { type RootRouteOptions, RouterContextProvider, RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { getGlobalStartContext } from "@tanstack/react-start"
import { getGlobalStartContext as readStartContext } from "@tanstack/start-client-core"
import { runWithStartContext } from "@tanstack/start-storage-context"
import { IntlProvider } from "use-intl/react"
import { afterEach, assert, describe, expect, it, vi } from "vite-plus/test"

import { recheckRefusedSession, recordUserDataOwner, rerouteRevalidatedSession } from "~/src/integrations/better-auth/auth.routes"
import { retryTransientFailures } from "~/src/integrations/tanstack-query/query.retry"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { Route as RootRoute } from "~/src/routes/__root"

import { getRouter } from "~/src/router"

const beforeLoad = vi.hoisted(() => vi.fn<() => void>())

vi.mock(import("~/src/integrations/better-auth/auth.routes"), async (importOriginal) => ({
  ...(await importOriginal()),
  recheckRefusedSession: vi.fn<typeof recheckRefusedSession>().mockResolvedValue(undefined),
  recordUserDataOwner: vi.fn<typeof recordUserDataOwner>(),
  rerouteRevalidatedSession: vi.fn<typeof rerouteRevalidatedSession>(),
}))

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getRequest: () => new Request("http://localhost/"),
}))

vi.mock(import("~/src/routeTree.gen"), async (importOriginal) => {
  const { routeTree } = await importOriginal()
  const { useQueryClient } = await import("@tanstack/react-query")
  const { createElement } = await import("react")
  const RouterData = () => createElement("p", undefined, useQueryClient().getQueryData<string>(["router-data"]))

  Object.assign(routeTree, { children: undefined, options: { ...routeTree.options, beforeLoad, component: RouterData } })

  return { routeTree }
})

afterEach(() => {
  beforeLoad.mockReset()
  vi.mocked(recheckRefusedSession).mockClear()
  vi.mocked(recordUserDataOwner).mockClear()
})

const NONCE = "0123456789abcdef0123456789abcdef"

const rootOptions: Pick<RootRouteOptions, "component" | "shellComponent"> = RootRoute.options
const RootShell = rootOptions.shellComponent

const runWithRequestContext = <Result,>({
  contextAfterGlobalMiddlewares,
  run,
}: {
  readonly contextAfterGlobalMiddlewares: object
  readonly run: () => Result
}): Result => {
  vi.mocked(getGlobalStartContext).mockImplementationOnce(readStartContext)

  return runWithStartContext(
    { contextAfterGlobalMiddlewares, getRouter, handlerType: "router", request: new Request("http://localhost/"), startOptions: {} },
    run,
  )
}

describe(getRouter, () => {
  it("gives the router the nonce of the request it renders, so its scripts match the page's policy", () => {
    expect(runWithRequestContext({ contextAfterGlobalMiddlewares: { nonce: NONCE }, run: getRouter }).options.ssr).toStrictEqual({
      nonce: NONCE,
    })
  })

  it("writes only the request's nonce into the page, whatever else a global middleware adds to the request context", async () => {
    const leak = { "data-request-context": "leaked" }
    const router = runWithRequestContext({
      contextAfterGlobalMiddlewares: { attrs: leak, nonce: NONCE, scriptProps: leak },
      run: getRouter,
    })
    const { queryClient } = router.options.context
    router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: ["/"] }) })
    await router.load()
    await preloadNamespaces({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespaces: I18N.ROOT_NAMESPACES, queryClient })
    assert(RootShell, "The root route must provide an HTML document shell")

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <RouterContextProvider router={router}>
          <RootShell>
            <p>Application content</p>
          </RootShell>
        </RouterContextProvider>
      </QueryClientProvider>,
    )

    expect(router.options.ssr).toStrictEqual({ nonce: NONCE })
    expect(html).toMatch(new RegExp(`<script nonce="${NONCE}">[^<]*localStorage`, "u"))
    expect(html).not.toContain("data-request-context")
  })

  it("leaves the nonce out where no request is rendered, as in the browser and in prerendered pages", () => {
    expect(getRouter().options.ssr).toStrictEqual({})
  })

  it("adds no global listener on the server, which creates a router for every request", () => {
    const addEventListener = vi.fn<typeof globalThis.addEventListener>()
    vi.stubGlobal("addEventListener", addEventListener)
    getRouter()

    expect(addEventListener).not.toHaveBeenCalled()
  })

  it("never reports a rendered page on the server, where there is no page to move the focus in", async () => {
    const router = getRouter()
    const onRendered = vi.fn<() => void>()
    router.subscribe("onRendered", onRendered)
    router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: ["/"] }) })
    await router.load()

    expect(router.isServer).toBe(true)
    expect(onRendered).not.toHaveBeenCalled()
  })

  it("creates isolated query caches for separate requests", () => {
    const first = getRouter()
    const second = getRouter()

    expect(first.options.context.queryClient).not.toBe(second.options.context.queryClient)
  })
})

describe("the pages of the router", () => {
  it("renders the route through its SSR query provider", async () => {
    const router = getRouter()
    router.options.context.queryClient.setQueryData(["router-data"], "Router content")
    router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: ["/"] }) })
    await router.load()
    await preloadNamespaces({
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      namespaces: I18N.ROOT_NAMESPACES,
      queryClient: router.options.context.queryClient,
    })

    expect(renderToString(<RouterProvider router={router} />)).toContain("Router content")
  })

  it("rewrites locale paths through the native router configuration", () => {
    const router = getRouter()
    const input = router.options.rewrite?.input
    const output = router.options.rewrite?.output

    expect(input?.({ url: new URL("http://localhost/pl-PL/docs") })).toStrictEqual(new URL("http://localhost/docs"))
    expect(output?.({ url: new URL("http://localhost/docs") })).toStrictEqual(new URL("http://localhost/docs"))
  })

  it("renders a translated root loading failure during SSR without private details", async () => {
    beforeLoad.mockImplementation(() => {
      throw new Error("private server failure")
    })
    const router = getRouter()
    router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: ["/"] }) })
    await router.load()
    await preloadNamespaces({
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      namespaces: I18N.ROOT_NAMESPACES,
      queryClient: router.options.context.queryClient,
    })

    const html = renderToString(
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <RouterProvider router={router} />
      </IntlProvider>,
    )

    expect(html).toContain("Something went wrong")
    expect(html).toContain("Reload")
    expect(html).not.toContain("private server failure")
  })
})

describe("the queries of the router", () => {
  it("hands every failed query and mutation to the session recheck with the router that runs the guards", async () => {
    const router = getRouter()
    const { queryClient } = router.options.context
    const refused = new Error(ERROR_CODES.UNAUTHORIZED)
    const refuse = () => Promise.reject(refused)

    await expect(queryClient.query({ queryFn: refuse, queryKey: ["refused"] })).rejects.toBe(refused)
    await expect(queryClient.getMutationCache().build(queryClient, { mutationFn: refuse }).execute(undefined)).rejects.toBe(refused)

    expect(vi.mocked(recheckRefusedSession).mock.calls).toStrictEqual([
      [{ error: refused, queryClient, router }],
      [{ error: refused, queryClient, router }],
    ])
  })

  it("shows every change to the query cache to the record of whose data it holds and to the background session check", () => {
    const router = getRouter()
    const { queryClient } = router.options.context
    queryClient.setQueryData(["router-data"], "Router content")

    expect(vi.mocked(recordUserDataOwner).mock.calls).toContainEqual([{ queryClient, router }])
    expect(vi.mocked(rerouteRevalidatedSession).mock.calls).toContainEqual([{ queryClient, router }])
  })

  it("hydrates the page's messages without a removal timer per namespace, which would lengthen the first task", async () => {
    const server = new QueryClient()
    await preloadNamespaces({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespaces: I18N.ROOT_NAMESPACES, queryClient: server })
    vi.useFakeTimers()
    const { queryClient } = getRouter().options.context

    hydrate(queryClient, dehydrate(server))

    expect(queryClient.getQueryCache().getAll()).toHaveLength(I18N.ROOT_NAMESPACES.length)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("leaves loading to TanStack Query: a preloaded route runs its loader again, which reads the query cache", () => {
    expect(getRouter().options).toMatchObject({ defaultPreloadStaleTime: 0 })
    expect(getRouter().options.defaultStaleTime).toBeUndefined()
  })

  it.each([
    { retry: retryTransientFailures, ssr: false, where: "in the browser, only the queries whose failure can pass" },
    { retry: false, ssr: true, where: "never on the server, which is TanStack Query's default there" },
  ])("retries $where", ({ retry, ssr }) => {
    vi.stubEnv("SSR", ssr)

    expect(getRouter().options.context.queryClient.getDefaultOptions().queries?.retry).toBe(retry)
  })
})
