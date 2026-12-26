import { Profiler, type ProfilerOnRenderCallback, Suspense } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useFormatter } from "use-intl/react"
import { expect, it, vi } from "vite-plus/test"

import { MessageProbe } from "~/src/providers/__test__/fixtures/message-probe"
import { RerenderingPage } from "~/src/providers/__test__/fixtures/rerendering-page"
import { TranslationsProvider } from "~/src/providers/translations-provider"

import { SessionZone } from "~/src/integrations/better-auth/__test__/fixtures/auth.session-zone"
import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, messagesQueryOptions, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { renderWithRouter } from "~/src/lib/testing/lib/render"

import errorsGlobalMessages from "~/messages/en-US/errors.global.json"
import pagesLandingMessages from "~/messages/en-US/pages.landing.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/integrations/use-intl/i18n.tree"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, buildMessageTree: vi.fn<typeof actual.buildMessageTree>(actual.buildMessageTree) }
})

const LOS_ANGELES = "America/Los_Angeles"
const WARSAW = "Europe/Warsaw"

const ACTIVATED_AT = new Date("2025-01-01T12:00:00Z")
const PUBLISHED_ON = new Date("2026-11-14")
const PENDING = "pending"

const DateProbe = () => {
  const format = useFormatter()

  return (
    <>
      <p data-testid="instant">{`${format.dateTime(ACTIVATED_AT, "date")}, ${format.dateTime(ACTIVATED_AT, "time")}`}</p>
      <p data-testid="calendar-date">{format.dateTime(PUBLISHED_ON, "calendarDate")}</p>
    </>
  )
}

const loadNamespaces = ({
  namespaces = ROOT_NAMESPACES,
  queryClient,
}: {
  readonly namespaces?: readonly string[]
  readonly queryClient: QueryClient
}) => act(() => preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces, queryClient }))

const renderDates = async () => {
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: ROOT_NAMESPACES, queryClient })

  return renderWithRouter({
    queryClient,
    ui: (
      <Suspense fallback={PENDING}>
        <TranslationsProvider>
          <DateProbe />
        </TranslationsProvider>
      </Suspense>
    ),
  })
}

it("loads shared translations through React Query before rendering consumers", async () => {
  const { queryClient } = renderWithRouter({
    ui: (
      <Suspense fallback={PENDING}>
        <TranslationsProvider>
          <MessageProbe message="errors.global.title" />
        </TranslationsProvider>
      </Suspense>
    ),
  })

  expect(screen.getByText(PENDING)).toBeInTheDocument()
  expect(screen.queryByText(errorsGlobalMessages.title)).toBeNull()

  await loadNamespaces({ queryClient })

  expect(screen.getByText(errorsGlobalMessages.title)).toBeInTheDocument()
  expect(queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "errors.global" }).queryKey)).toStrictEqual(
    errorsGlobalMessages,
  )
})

it("adds the namespaces declared by matched routes to the shared translations", async () => {
  const root = createRootRoute({
    component: () => (
      <Suspense fallback={PENDING}>
        <TranslationsProvider>
          <MessageProbe message="errors.global.title" />
          <Outlet />
        </TranslationsProvider>
      </Suspense>
    ),
  })
  const landing = createRoute({
    component: () => <MessageProbe message="pages.landing.metadata.title" />,
    getParentRoute: () => root,
    path: "/landing",
    staticData: { namespaces: ["pages.landing"] },
  })
  const router = createRouter({ history: createMemoryHistory({ initialEntries: ["/landing"] }), routeTree: root.addChildren([landing]) })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())

  await loadNamespaces({ namespaces: [...ROOT_NAMESPACES, "pages.landing"], queryClient })

  expect(screen.getByText(pagesLandingMessages.metadata.title)).toBeInTheDocument()
  expect(screen.getByText(errorsGlobalMessages.title)).toBeInTheDocument()
  expect(queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "pages.landing" }).queryKey)).toStrictEqual(
    pagesLandingMessages,
  )
})

it("formats dates in UTC for a visitor nobody has signed in as, and keeps calendar dates on their day", async () => {
  await renderDates()

  expect(screen.getByTestId("instant")).toHaveTextContent("Jan 1, 2025, 12:00 PM UTC")
  expect(screen.getByTestId("calendar-date")).toHaveTextContent("Nov 14, 2026")
})

it("formats dates in the time zone a route's guard gives, with its label, until the visitor leaves that route", async () => {
  const root = createRootRoute({
    component: () => (
      <Suspense fallback={PENDING}>
        <TranslationsProvider>
          <DateProbe />
        </TranslationsProvider>
      </Suspense>
    ),
  })
  const workspace = createRoute({
    beforeLoad: () => ({ timeZone: LOS_ANGELES }),
    getParentRoute: () => root,
    path: ROUTES.APP.INDEX,
  })
  const settings = createRoute({ getParentRoute: () => workspace, path: "/settings" })
  const home = createRoute({ getParentRoute: () => root, path: ROUTES.HOME })
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [ROUTES.APP.SETTINGS.INDEX] }),
    routeTree: root.addChildren([home, workspace.addChildren([settings])]),
  })
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: ROOT_NAMESPACES, queryClient })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())

  expect(screen.getByTestId("instant")).toHaveTextContent("Jan 1, 2025, 4:00 AM PST")
  expect(screen.getByTestId("calendar-date")).toHaveTextContent("Nov 14, 2026")

  await act(() => router.navigate({ to: ROUTES.HOME }))

  expect(screen.getByTestId("instant")).toHaveTextContent("Jan 1, 2025, 12:00 PM UTC")
})

it("keeps formatting in UTC when a session in another time zone arrives after the page hydrated", async () => {
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: ROOT_NAMESPACES, queryClient })
  renderWithRouter({
    queryClient,
    ui: (
      <Suspense fallback={PENDING}>
        <TranslationsProvider>
          <DateProbe />
          <SessionZone />
        </TranslationsProvider>
      </Suspense>
    ),
  })
  const session = createAuthSessionFixture()

  act(() => {
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, { ...session, user: { ...session.user, timezone: WARSAW } })
  })

  await expect(screen.findByText(WARSAW)).resolves.toBeInTheDocument()
  expect(screen.getByTestId("instant")).toHaveTextContent("Jan 1, 2025, 12:00 PM UTC")
})

it("builds its message tree once, not again on every render with the same namespaces", async () => {
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: ROOT_NAMESPACES, queryClient })
  renderWithRouter({ queryClient, ui: <RerenderingPage /> })
  const user = userEvent.setup({ delay: null })
  const builds = vi.mocked(buildMessageTree).mock.calls.length

  await user.click(screen.getByRole("button", { name: "0" }))
  await user.click(screen.getByRole("button", { name: "1" }))

  expect(screen.getByRole("button", { name: "2" })).toBeInTheDocument()
  expect(buildMessageTree).toHaveBeenCalledTimes(builds)
})

it("renders again when navigation changes the namespaces its routes declare, and not on any other navigation", async () => {
  const renders = vi.fn<ProfilerOnRenderCallback>()
  const root = createRootRoute({ component: Outlet })
  const privacy = createRoute({ component: () => <h1>Privacy</h1>, getParentRoute: () => root, path: ROUTES.PRIVACY })
  const terms = createRoute({ component: () => <h1>Terms</h1>, getParentRoute: () => root, path: ROUTES.TERMS })
  const home = createRoute({
    component: () => <h1>Home</h1>,
    getParentRoute: () => root,
    path: ROUTES.HOME,
    staticData: { namespaces: ["pages.landing"] },
  })
  const router = createRouter({
    InnerWrap: ({ children }) => (
      <>
        <Profiler id="translations" onRender={renders}>
          <TranslationsProvider>
            <MessageProbe message="errors.global.title" />
          </TranslationsProvider>
        </Profiler>
        {children}
      </>
    ),

    history: createMemoryHistory({ initialEntries: [ROUTES.PRIVACY] }),
    routeTree: root.addChildren([privacy, terms, home]),
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: [...ROOT_NAMESPACES, "pages.landing"], queryClient })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())
  renders.mockClear()

  await act(() => router.navigate({ to: ROUTES.TERMS }))

  expect(screen.getByRole("heading", { name: "Terms" })).toBeInTheDocument()
  expect(renders).not.toHaveBeenCalled()

  await act(() => router.navigate({ to: ROUTES.HOME }))

  expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument()
  expect(renders).toHaveBeenCalledWith(
    "translations",
    "update",
    expect.any(Number),
    expect.any(Number),
    expect.any(Number),
    expect.any(Number),
  )
})
