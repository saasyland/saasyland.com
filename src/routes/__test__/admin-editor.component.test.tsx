import { type ReactElement, memo } from "react"

import type { Outlet } from "@tanstack/react-router"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { RECENT_COMMANDS } from "~/src/modules/_core/constants/search"
import { DEFAULT_PERIOD } from "~/src/modules/_core/constants/time-series"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { routePage } from "~/src/routes/__test__/fixtures/route-page"
import { Route as AdminRoute } from "~/src/routes/admin"
import { Route as DashboardRoute } from "~/src/routes/admin.index"
import { Route as SettingsRoute } from "~/src/routes/admin.settings"

import { SETTINGS_TAB } from "~/src/data/auth"

import { adminMessages, adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminCommandPalette } from "~/src/presentation/components/custom/admin/admin-command-palette"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminSettingsPending } from "~/src/presentation/components/custom/admin/admin-settings-pending"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"

import authSecurityMessages from "~/messages/en-US/auth.security.json"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import dashboardAuthMessages from "~/messages/en-US/dashboard.auth.json"
import dashboardCoursesMessages from "~/messages/en-US/dashboard.courses.json"
import dashboardNewsletterMessages from "~/messages/en-US/dashboard.newsletter.json"
import dashboardPaymentsMessages from "~/messages/en-US/dashboard.payments.json"
import navigationAnalyticsMessages from "~/messages/en-US/navigation.analytics.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import navigationCoursesMessages from "~/messages/en-US/navigation.courses.json"
import navigationNewsletterMessages from "~/messages/en-US/navigation.newsletter.json"
import navigationPaymentsMessages from "~/messages/en-US/navigation.payments.json"
import navigationPostEditorMessages from "~/messages/en-US/navigation.post-editor.json"
import navigationProductsMessages from "~/messages/en-US/navigation.products.json"
import pagesAdminDashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import pagesAdminSettingsMessages from "~/messages/en-US/pages.admin.settings.json"
import pagesAdminSidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const outlet = vi.hoisted(() => vi.fn<() => typeof Outlet>())

vi.mock(import("@tanstack/react-router"), async (importOriginal) => ({
  ...(await importOriginal()),

  get Outlet() {
    return outlet()
  },
}))

beforeEach(() => {
  outlet.mockReturnValue(memo(() => null))
})

vi.mock(import("~/src/hooks/use-mobile"), () => ({ useIsMobile: () => false }))

const EDITOR_PAGES = [
  navigationAuthMessages.admin.dashboard,
  navigationCoursesMessages.admin.courses,
  navigationNewsletterMessages.admin.newsletter,
  navigationPostEditorMessages.admin.blog,
  navigationAuthMessages.admin.settings,
]

const STAFF_ONLY_PAGES = [
  navigationAnalyticsMessages.admin.analytics,
  navigationProductsMessages.admin.products,
  navigationPaymentsMessages.admin.orders,
  navigationAuthMessages.admin.userManagement,
]

const editorQueryClient = () => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.EDITOR }))

  return queryClient
}

const AdminLayout = routePage(AdminRoute)
const DashboardPage = routePage(DashboardRoute)
const SettingsPage = routePage(SettingsRoute)

const renderAsEditor = ({ path = ROUTES.ADMIN.INDEX, ui }: { readonly path?: string; readonly ui: ReactElement }) =>
  renderWithRouter({
    queryClient: editorQueryClient(),
    router: createTestRouter({ path, routeTree }),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })

afterEach(() => {
  globalThis.localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("the admin console of an editor", () => {
  it("lists in the sidebar and its skeleton only the pages an editor can open", () => {
    renderAsEditor({ ui: <AdminLayout /> })
    const navigation = screen.getByRole("navigation", { name: pagesAdminSidebarMessages.navigationLabel })

    expect(
      within(navigation)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toStrictEqual(EDITOR_PAGES)
    expect(within(navigation).queryByText(pagesAdminSidebarMessages.groups.catalog)).toBeNull()

    const { container } = renderAsEditor({ ui: <AdminPending /> })

    expect(container.querySelectorAll(".h-8.items-center.px-2")).toHaveLength(EDITOR_PAGES.length)
  })

  it("offers in the command palette only the pages, actions and recent entries an editor can open", async () => {
    globalThis.localStorage.setItem(
      RECENT_COMMANDS.STORAGE_KEY,
      JSON.stringify([
        { detail: "", group: "pages", title: "Orders", to: ROUTES.ADMIN.ORDERS },
        { detail: "", group: "pages", title: "Settings", to: ROUTES.ADMIN.SETTINGS },
      ]),
    )
    const user = userEvent.setup()
    renderAsEditor({ ui: <AdminCommandPalette /> })

    await user.click(screen.getByRole("button", { name: paletteMessages.admin.title }))
    const items = within(await screen.findByRole("dialog"))
      .getAllByRole("menuitem")
      .map((item) => item.textContent)

    expect(items).toContain("Settings")
    expect(items).toContain(navigationCoursesMessages.command.newCourse)
    expect(items).not.toContain("Orders")
    expect(items.filter((item) => STAFF_ONLY_PAGES.some((page) => item.startsWith(page)))).toStrictEqual([])
  })

  it("shows an editor the dashboard of the content, the courses and the newsletter, in the page and its skeleton", () => {
    vi.spyOn(DashboardRoute, "useSearch").mockReturnValue({ period: DEFAULT_PERIOD })
    renderAsEditor({ ui: <DashboardPage /> })

    for (const label of [dashboardCoursesMessages.newLearners, dashboardNewsletterMessages.newSubscribers]) {
      expect(screen.getByRole("link", { name: label })).toBeVisible()
    }

    for (const label of [dashboardPaymentsMessages.netRevenue, dashboardPaymentsMessages.paidOrders, dashboardAuthMessages.signups.title]) {
      expect(screen.queryByRole("link", { name: label })).toBeNull()
    }

    expect(screen.getByRole("heading", { level: 2, name: dashboardCoursesMessages.progress.title })).toBeVisible()

    for (const title of [
      dashboardPaymentsMessages.revenue.title,
      dashboardAuthMessages.signups.title,
      pagesAdminDashboardMessages.users.title,
      pagesAdminDashboardMessages.activity.title,
    ]) {
      expect(screen.queryByRole("heading", { name: title })).toBeNull()
    }

    expect(screen.queryByRole("link", { name: navigationPaymentsMessages.dashboard.orders })).toBeNull()

    const { container } = renderAsEditor({ ui: <AdminDashboardPending /> })

    expect(container.querySelectorAll(".gap-px > div")).toHaveLength(2)
    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })

  it("shows an editor their own settings without the business section, in the page and its skeleton", () => {
    stubMatchMedia(() => false)
    vi.spyOn(SettingsRoute, "useSearch").mockReturnValue({ tab: SETTINGS_TAB.BUSINESS })
    renderAsEditor({ path: ROUTES.ADMIN.SETTINGS, ui: <SettingsPage /> })

    expect(screen.queryByRole("tab", { name: settingsMessages.sections.business.title })).toBeNull()
    expect(screen.queryByRole("heading", { name: pagesAdminSettingsMessages.logo.title })).toBeNull()
    expect(screen.getByRole("tab", { name: settingsMessages.sections.profile.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("heading", { name: authSecurityMessages.name.title })).toBeVisible()

    const { container } = renderAsEditor({ path: ROUTES.ADMIN.SETTINGS, ui: <AdminSettingsPending /> })

    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })
})
