import type { ComponentProps } from "react"

import type { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter, notFound } from "@tanstack/react-router"
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { CHANGELOG_DAYS } from "virtual:changelog-pages"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { selectTriggerNamed } from "~/src/platform/testing/lib/select-trigger-name"

import type * as docsIntegration from "~/src/integrations/fumadocs/fumadocs.docs"
import { loadChangelog, loadChangelogPage, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { Route as SiteRoute } from "~/src/routes/_site"
import { Route as DocsRoute } from "~/src/routes/_site.docs"
import { Route as DocsPageRoute } from "~/src/routes/_site.docs.$"
import { Route as DocsIndexRoute } from "~/src/routes/_site.docs.index"
import { Route as ChangelogDayRoute } from "~/src/routes/_site.docs.project.changelog.$day"
import { Route as ChangelogFirstPageRoute } from "~/src/routes/_site.docs.project.changelog.index"
import { Route as ChangelogPageRoute } from "~/src/routes/_site.docs.project.changelog.page.$page"

import { CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"
import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"

import { changelogPageOf, changelogPagePath } from "~/src/lib/changelog-page"

import { ChangelogPageContent } from "~/src/presentation/components/custom/changelog/changelog-page-content"
import { DocsContent } from "~/src/presentation/components/custom/docs/docs-content"

import changelogPageMessages from "~/messages/en-US/components.custom.changelog-page.json"
import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json"
import navigationMessages from "~/messages/en-US/components.custom.navigation.json"
import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import contentNavigationMessages from "~/messages/en-US/navigation.content.json"
import { APP_GITHUB_OWNER, APP_GITHUB_REPO, APP_GITHUB_URL } from "~/src/presentation/branding"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

const LAYOUT_DATA: typeof DocsRoute.types.loaderData = {
  tree: { $fumadocs_loader: "page-tree", data: JSON.stringify({ children: [], name: "Documentation" }) },
}

vi.mock("~/src/integrations/fumadocs/fumadocs.docs", async (original) => ({
  ...(await original<typeof docsIntegration>()),
  loadChangelog: vi.fn(),
  loadChangelogPage: vi.fn(),
  loadDocsPage: vi.fn(),
}))
vi.mock("~/src/presentation/components/custom/changelog/changelog-page-content", () => ({
  ChangelogPageContent: vi.fn(() => <p>Older changes</p>),
}))
vi.mock("~/src/presentation/components/custom/docs/docs-content", () => ({
  DocsContent: vi.fn(() => <p>Documentation content</p>),
}))
vi.mock(import("@fumadocs/base-ui/layouts/docs"), async (original) => ({
  ...(await original()),

  DocsLayout: ({ children, nav, sidebar, links, themeSwitch }: ComponentProps<typeof DocsLayout>) => (
    <div>
      <nav aria-label="Documentation navigation">
        {typeof nav?.title !== "function" && <a href={nav?.url}>{nav?.title}</a>}
        <div>{links?.find((link) => link.type === "custom")?.children}</div>
      </nav>
      <aside aria-label="Documentation sidebar">{typeof sidebar === "object" && sidebar.footer}</aside>
      <main>{children}</main>
      <span data-testid="builtin-theme-switch">{String(themeSwitch?.enabled)}</span>
      <span data-testid="sidebar-collapsible">{typeof sidebar === "object" && String(sidebar.collapsible)}</span>
    </div>
  ),
}))

const createDocsRouter = ({ href, layout }: { href: string; layout: () => unknown }) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(SiteRoute.options, { getParentRoute: () => root, id: "_site" })
  Object.assign(DocsRoute.options, { getParentRoute: () => SiteRoute, id: "/docs", loader: layout, path: "/docs" })
  Object.assign(DocsIndexRoute.options, { getParentRoute: () => DocsRoute, id: "/", path: "/" })
  Object.assign(DocsPageRoute.options, { getParentRoute: () => DocsRoute, id: "/$", path: "/$" })
  Object.assign(ChangelogDayRoute.options, {
    getParentRoute: () => DocsRoute,
    id: "/project/changelog/$day",
    path: "/project/changelog/$day",
  })
  Object.assign(ChangelogPageRoute.options, {
    getParentRoute: () => DocsRoute,
    id: "/project/changelog/page/$page",
    path: "/project/changelog/page/$page",
  })
  Object.assign(ChangelogFirstPageRoute.options, {
    getParentRoute: () => DocsRoute,
    id: "/project/changelog/",
    path: "/project/changelog/",
  })
  const docs = DocsRoute.addChildren([DocsIndexRoute, DocsPageRoute, ChangelogDayRoute, ChangelogPageRoute, ChangelogFirstPageRoute])

  return createRouter({
    context: { queryClient },
    defaultPendingMs: 0,
    history: createMemoryHistory({ initialEntries: [href] }),
    routeTree: root.addChildren([SiteRoute.addChildren([docs])]),
  })
}

const renderDocs = (router: ReturnType<typeof createDocsRouter>) =>
  render(
    <QueryClientProvider client={router.options.context.queryClient}>
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.mocked(loadChangelog).mockResolvedValue({
    breadcrumbs: [{ name: "Changelog", pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX }],
    description: "Notable changes",
    locale: "en-US",
    metaDescription: undefined,
    metaTitle: undefined,
    path: "project/changelog.en-US.mdx",
    pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX,
    section: "Project",
    title: "Changelog",
    toc: [{ depth: 3, title: "Monday, November 30", url: "#2026-11-30" }],
  })
  vi.mocked(loadDocsPage).mockImplementation((slug = "") =>
    Promise.resolve({
      breadcrumbs: [{ name: "Documentation", pathname: ROUTES.DOCS.INDEX }],
      description: "Documentation description",
      locale: "en-US" as const,
      metaDescription: undefined,
      metaTitle: undefined,
      path: `${slug === "" ? "index" : slug}.mdx`,
      pathname: slug === "" ? "/docs" : `/docs/${slug}`,
      section: undefined,
      title: slug === "" ? "Introduction" : slug,
    }),
  )
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
  vi.stubGlobal("CSS", { supports: () => true })
  vi.stubGlobal("scrollTo", vi.fn())
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

it.each([
  { href: "/docs", pageArguments: [], path: "index.mdx", title: "Introduction" },
  { href: "/docs/getting-started", pageArguments: ["getting-started"], path: "getting-started.mdx", title: "getting-started" },
])("loads documentation and its metadata at $href", async ({ href, pageArguments, path, title }) => {
  const router = createDocsRouter({ href, layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())
  expect(screen.getByText("Documentation content")).toBeVisible()
  expect(screen.getAllByRole("navigation", { name: navigationMessages.ariaLabel })).toHaveLength(1)
  expect(
    within(screen.getByRole("navigation", { name: "Documentation navigation" })).getByRole("link", {
      name: contentNavigationMessages.header.docs,
    }),
  ).toHaveAttribute("href", ROUTES.DOCS.INDEX)
  expect(screen.getByRole("link", { name: `${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}` })).toHaveAttribute("href", APP_GITHUB_URL)
  expect(
    within(screen.getByRole("complementary", { name: "Documentation sidebar" })).getByRole("button", {
      name: selectTriggerNamed(localeSwitcherMessages.label),
    }),
  ).toHaveTextContent("English")
  expect(screen.getByTestId("builtin-theme-switch")).toHaveTextContent("false")
  expect(screen.getByRole("link", { name: navigationMessages.skipToContent })).toHaveAttribute("href", `#${DOCS_CONTENT_ID}`)
  expect(screen.getByTestId("sidebar-collapsible")).toHaveTextContent("false")
  expect(screen.getByRole("contentinfo")).toBeInTheDocument()
  const page: unknown = expect.objectContaining({ path, title })
  expect(vi.mocked(DocsContent).mock.calls[0]?.[0]).toStrictEqual({ page })
  expect(loadDocsPage).toHaveBeenCalledWith(...pageArguments)
  expect(router.state.matches.at(-1)?.loaderData).toMatchObject({
    description: "Documentation description",
    locale: "en-US",
    pathname: href,
    title,
  })
  expect(router.state.matches.some((match) => match.links?.some((link) => link?.rel === "stylesheet") === true)).toBe(true)
  expect(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.textContent).toContain('"@type":"BreadcrumbList"')
  router.options.context.queryClient.clear()
})

it("shows the docs-shaped skeleton while the documentation layout loads", async () => {
  const { container } = renderDocs(createDocsRouter({ href: "/docs", layout: () => Promise.withResolvers<never>().promise }))
  await waitFor(() => {
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })
  expect(screen.getByRole("navigation", { name: navigationMessages.ariaLabel })).toBeVisible()
  expect(screen.queryByText("Documentation content")).not.toBeInTheDocument()
})

it("keeps the docs layout and shows the page skeleton in place of the article while the next docs page loads", async () => {
  const router = createDocsRouter({ href: "/docs", layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())
  vi.mocked(loadDocsPage).mockReturnValueOnce(Promise.withResolvers<never>().promise)

  act(() => {
    void router.navigate({ params: { _splat: "getting-started" }, to: "/docs/$" })
  })

  await waitFor(() => {
    expect(screen.getByRole("main", { busy: true })).toBeInTheDocument()
  })
  expect(screen.getByRole("navigation", { name: "Documentation navigation" })).toBeVisible()
  expect(screen.getByText("Documentation content")).not.toBeVisible()
  router.options.context.queryClient.clear()
})

it("shows a missing docs page as the not-found page in the docs' content landmark", async () => {
  vi.mocked(loadDocsPage).mockRejectedValue(notFound())
  const router = createDocsRouter({ href: "/docs/missing", layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())

  const heading = screen.getByRole("heading", { level: 1, name: notFoundMessages.title })
  expect(heading.closest("main")).toHaveAttribute("id", DOCS_CONTENT_ID)
  expect(screen.queryByText("Documentation content")).not.toBeInTheDocument()
  expect(router.state.matches.at(-1)?.status).toBe("notFound")
  router.options.context.queryClient.clear()
})

it.each([
  { day: CHANGELOG_DAYS[I18N.DEFAULT_LOCALE].at(0) ?? "", page: CHANGELOG_FIRST_PAGE },
  { day: CHANGELOG_DAYS[I18N.DEFAULT_LOCALE].at(-1) ?? "", page: changelogPageOf(CHANGELOG_DAYS[I18N.DEFAULT_LOCALE].length - 1) },
])("sends the page $day had to that day on the changelog page that holds it now", async ({ day, page }) => {
  vi.mocked(loadChangelogPage).mockResolvedValue({
    breadcrumbs: [{ name: "Changelog", pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX }],
    description: "Older changes",
    locale: "en-US",
    metaDescription: "Older changes",
    metaTitle: "Changelog, page 3",
    path: "en-US/3.mdx",
    pathname: changelogPagePath(page),
    section: "Project",
    title: "Changelog, page 3",
    toc: [],
  })
  const router = createDocsRouter({ href: `${ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}/${day}`, layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())

  expect(router.state.location.pathname).toBe(changelogPagePath(page))
  expect(router.state.location.hash).toBe(day)
  router.options.context.queryClient.clear()
})

it("shows an older page of the changelog in the docs layout, with its breadcrumb", async () => {
  const page = {
    breadcrumbs: [{ name: "Changelog, page 2", pathname: changelogPagePath(2) }],
    description: "Older changes",
    locale: "en-US" as const,
    metaDescription: "Older changes",
    metaTitle: "Changelog, page 2",
    path: "en-US/2.mdx",
    pathname: changelogPagePath(2),
    section: "Project",
    title: "Changelog, page 2",
    toc: [{ depth: 3, title: "Monday, November 30", url: `${ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}#2026-11-30` }],
  }
  vi.mocked(loadChangelogPage).mockResolvedValue(page)
  const router = createDocsRouter({ href: changelogPagePath(2), layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())

  expect(screen.getByText("Older changes")).toBeVisible()
  expect(loadChangelogPage).toHaveBeenCalledWith("2")
  expect(vi.mocked(ChangelogPageContent).mock.calls[0]?.[0]).toStrictEqual({
    description: page.description,
    path: page.path,
    title: page.title,
    toc: page.toc,
  })
  expect(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.textContent).toContain('"@type":"BreadcrumbList"')
  router.options.context.queryClient.clear()
})

it("shows the first page of the changelog with the list of every day beside it", async () => {
  const router = createDocsRouter({ href: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())

  expect(screen.getByText("Documentation content")).toBeVisible()
  expect(loadChangelog).toHaveBeenCalledOnce()
  expect(loadDocsPage).not.toHaveBeenCalled()
  const page: unknown = expect.objectContaining({ path: "project/changelog.en-US.mdx" })
  expect(vi.mocked(DocsContent).mock.calls[0]?.[0]).toStrictEqual({
    page,
    toc: [{ depth: 3, title: "Monday, November 30", url: "#2026-11-30" }],
    tocTitle: changelogPageMessages.allDays,
  })
  router.options.context.queryClient.clear()
})

it("shows the address of a day the changelog never had as the docs' not-found page", async () => {
  const router = createDocsRouter({ href: `${ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}/2026-11-31`, layout: () => LAYOUT_DATA })
  renderDocs(router)
  await act(() => router.load())

  expect(screen.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeInTheDocument()
  expect(router.state.matches.at(-1)?.status).toBe("notFound")
  router.options.context.queryClient.clear()
})
