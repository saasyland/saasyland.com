import { Profiler, type ProfilerOnRenderCallback } from "react"

import { QueryClient, queryOptions, useSuspenseQuery } from "@tanstack/react-query"
import {
  Link,
  Outlet,
  RouterContextProvider,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from "@tanstack/react-router"
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"

import { leavePage, restorePage, showPage, startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { claimReload, listenForStaleBuilds } from "~/src/lib/browser/stale-build"

import { DefaultError } from "~/src/presentation/components/custom/page/default-error"

import { ROUTES } from "~/src/routes"

const renderFailure = (failure: "root" | "loader" | "render") => {
  const error = new Error("private database details")
  const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(error).mockResolvedValue("Recovered data")
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  const query = queryOptions({ queryFn: load, queryKey: ["route-data"] })
  const Page = () => <p>{useSuspenseQuery(query).data}</p>
  const root = createRootRoute({
    beforeLoad: async () => {
      if (failure === "root") {
        await queryClient.query(query)
      }
    },

    component: () => (
      <>
        <nav aria-label="Workspace">
          <Link to="/">Data</Link>
          <Link params={{ _splat: "other" }} to="/$">
            Other page
          </Link>
        </nav>
        <Outlet />
      </>
    ),
  })
  const index = createRoute({
    component: Page,
    getParentRoute: () => root,

    loader: async () => {
      if (failure === "loader") {
        await queryClient.query(query)
      }
    },

    path: "/",
  })
  const other = createRoute({ component: () => <p>Other content</p>, getParentRoute: () => root, path: "/$" })
  const router = createRouter({
    defaultErrorComponent: DefaultError,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: root.addChildren([index, other]),
  })
  setupRouterSsrQueryIntegration({ queryClient, router })
  const log = vi.spyOn(console, "error").mockReturnValue()
  vi.spyOn(console, "warn").mockReturnValue()
  render(
    <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
      <RouterProvider router={router} />
    </IntlProvider>,
  )

  return { error, load, log }
}

const DESTINATION = ROUTES.BLOG.INDEX

const MISSING_CHUNK = new TypeError(
  "Failed to fetch dynamically imported module: http://localhost:3000/_build/_site._marketing.blog-BLaFCBnh.js",
)

const MISSING_STYLESHEET = new Error("Unable to preload CSS for http://localhost:3000/_build/video-player-CQyycmlF.css")

const RELOAD = { href: DESTINATION, ignoreBlocker: true, reloadDocument: true, replace: true }

const renderStaleBuild = ({
  failing = "loader",
  loadFailure,
}: {
  readonly failing?: "component" | "loader"
  readonly loadFailure: Error
}) => {
  startPageLeaving()
  const root = createRootRoute({ component: Outlet })
  const home = createRoute({ component: () => <p>Home content</p>, getParentRoute: () => root, path: "/" })
  const blog = createRoute({
    component: lazyRouteComponent(() =>
      failing === "component" ? Promise.reject(loadFailure) : Promise.resolve({ default: () => <p>Blog content</p> }),
    ),

    getParentRoute: () => root,
    loader: () => (failing === "loader" ? Promise.reject(loadFailure) : Promise.resolve()),
    path: DESTINATION,
  })
  const router = createRouter({
    defaultErrorComponent: DefaultError,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: root.addChildren([home, blog]),
  })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  vi.spyOn(console, "error").mockReturnValue()
  render(
    <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
      <RouterProvider router={router} />
    </IntlProvider>,
  )

  return { navigate, router }
}

const failPreload = (error: Error): void => {
  globalThis.dispatchEvent(Object.assign(new Event("vite:preloadError"), { payload: error }))
}

beforeEach(() => vi.spyOn(globalThis, "scrollTo").mockReturnValue())

afterEach(() => {
  sessionStorage.clear()
})

describe(DefaultError, () => {
  it.each([
    ["root", 0],
    ["loader", 1],
    ["render", 1],
  ] as const)("retries a %s failure through the router without exposing private details", async (failure, workspaceNavigations) => {
    const { error, load, log } = renderFailure(failure)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent("Something went wrong")
    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong." })).toBeVisible()
    expect(screen.queryByRole("main")).not.toBeInTheDocument()
    expect(screen.getByRole("alert")).not.toHaveTextContent(error.message)
    expect(log).toHaveBeenCalledWith({ event: LOG_EVENT.PAGE.RENDER }, error)
    expect(screen.queryAllByRole("navigation", { name: "Workspace" })).toHaveLength(workspaceNavigations)

    await userEvent.click(screen.getByRole("button", { name: "Reload" }))

    await expect(screen.findByText("Recovered data")).resolves.toBeVisible()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it("renders the error page once for an error that no deploy caused", () => {
    const onRender = vi.fn<ProfilerOnRenderCallback>()
    vi.spyOn(console, "error").mockReturnValue()
    const router = createRouter({ history: createMemoryHistory({ initialEntries: ["/"] }), routeTree: createRootRoute() })
    render(
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
        <RouterContextProvider router={router}>
          <Profiler id="default-error" onRender={onRender}>
            <DefaultError error={new Error("private database details")} reset={vi.fn<() => void>()} />
          </Profiler>
        </RouterContextProvider>
      </IntlProvider>,
    )

    expect(screen.getByRole("alert")).toBeVisible()
    expect(onRender).toHaveBeenCalledOnce()
  })

  it("retries a failed query when returning through navigation without pressing reload", async () => {
    const { load } = renderFailure("render")

    await expect(screen.findByRole("alert")).resolves.toBeVisible()

    await userEvent.click(screen.getByRole("link", { name: "Other page" }))

    await expect(screen.findByText("Other content")).resolves.toBeVisible()

    await userEvent.click(screen.getByRole("link", { name: "Data" }))

    await expect(screen.findByText("Recovered data")).resolves.toBeVisible()
    expect(load).toHaveBeenCalledTimes(2)
  })
})

describe("a build file that a deploy removed", () => {
  it.each([
    ["its code", MISSING_CHUNK],
    ["a stylesheet Vite preloads for it", MISSING_STYLESHEET],
  ])("loads the destination as a new page when a newer deploy removed %s", async (_, error) => {
    onTestFinished(listenForStaleBuilds())
    failPreload(MISSING_STYLESHEET)
    const { navigate, router } = renderStaleBuild({ loadFailure: error })

    await expect(screen.findByText("Home content")).resolves.toBeVisible()

    act(() => {
      router.history.push(DESTINATION)
    })

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(RELOAD)
    })

    expect(document.querySelector("[data-slot=default-error]")).toHaveAttribute("aria-busy", "true")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("leaves a visitor who is going to another page alone and loads the page again only when they stay", async () => {
    onTestFinished(listenForStaleBuilds())
    failPreload(MISSING_STYLESHEET)
    const { navigate, router } = renderStaleBuild({ loadFailure: MISSING_STYLESHEET })

    await expect(screen.findByText("Home content")).resolves.toBeVisible()

    leavePage()

    act(() => {
      router.history.push(DESTINATION)
    })

    await waitFor(() => {
      expect(document.querySelector("[data-slot=default-error]")).toHaveAttribute("aria-busy", "true")
    })

    expect(navigate).not.toHaveBeenCalled()

    showPage()

    expect(navigate).not.toHaveBeenCalled()

    restorePage()

    expect(navigate).toHaveBeenCalledWith(RELOAD)
  })

  it("decides itself what to do when the code of a route's component is missing, so the router no longer reloads the page on its own", async () => {
    const { navigate, router } = renderStaleBuild({ failing: "component", loadFailure: MISSING_CHUNK })

    await expect(screen.findByText("Home content")).resolves.toBeVisible()

    act(() => {
      router.history.push(DESTINATION)
    })

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(RELOAD)
    })

    expect(Object.keys(sessionStorage).filter((key) => key.startsWith("tanstack_router_reload:"))).toStrictEqual([])
  })

  it("shows the error page when the destination's code is still missing after its reload", async () => {
    claimReload(DESTINATION)
    const { navigate, router } = renderStaleBuild({ loadFailure: MISSING_CHUNK })

    await expect(screen.findByText("Home content")).resolves.toBeVisible()

    act(() => {
      router.history.push(DESTINATION)
    })

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent("Something went wrong")
    expect(navigate).not.toHaveBeenCalled()
  })

  it("keeps the reload for the navigation when a preload of the destination failed first", async () => {
    const { navigate, router } = renderStaleBuild({ loadFailure: MISSING_CHUNK })

    await expect(screen.findByText("Home content")).resolves.toBeVisible()

    await act(() => router.preloadRoute({ to: DESTINATION }))

    expect(navigate).not.toHaveBeenCalled()
    expect(screen.getByText("Home content")).toBeVisible()

    act(() => {
      router.history.push(DESTINATION)
    })

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(RELOAD)
    })
  })
})
