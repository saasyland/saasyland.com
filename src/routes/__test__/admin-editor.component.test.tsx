import type { ReactElement } from "react"

import type { QueryClient } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SEARCH } from "~/src/modules/_core/constants/search"
import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"
import { AdminSettingsPending } from "~/src/presentation/components/custom/admin/settings/admin-settings-pending"

import securityMessages from "~/messages/en-US/auth.security.json"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import dashboardAuthMessages from "~/messages/en-US/dashboard.auth.json"
import dashboardCoursesMessages from "~/messages/en-US/dashboard.courses.json"
import dashboardNewsletterMessages from "~/messages/en-US/dashboard.newsletter.json"
import dashboardPaymentsMessages from "~/messages/en-US/dashboard.payments.json"
import analyticsNavigation from "~/messages/en-US/navigation.analytics.json"
import authNavigation from "~/messages/en-US/navigation.auth.json"
import coursesNavigation from "~/messages/en-US/navigation.courses.json"
import newsletterNavigation from "~/messages/en-US/navigation.newsletter.json"
import paymentsNavigation from "~/messages/en-US/navigation.payments.json"
import postEditorNavigation from "~/messages/en-US/navigation.post-editor.json"
import productsNavigation from "~/messages/en-US/navigation.products.json"
import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import adminSettingsMessages from "~/messages/en-US/pages.admin.settings.json"
import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const EDITOR_PAGES = [
  authNavigation.admin.dashboard,
  coursesNavigation.admin.courses,
  newsletterNavigation.admin.newsletter,
  postEditorNavigation.admin.blog,
  authNavigation.admin.settings,
]

const STAFF_ONLY_PAGES = [
  analyticsNavigation.admin.analytics,
  productsNavigation.admin.products,
  paymentsNavigation.admin.orders,
  authNavigation.admin.userManagement,
]

const renderAsEditor = (path: string) => renderPage({ account: { role: AUTH.ROLE.EDITOR }, path, seed: seedAdminQueries })

const renderSkeleton = (options: { readonly queryClient: QueryClient; readonly ui: ReactElement }) =>
  renderWithRouter({ ...options, router: createTestRouter({ path: ROUTES.ADMIN.INDEX, routeTree }) })

afterEach(() => {
  globalThis.localStorage.clear()
})

describe("the admin console of an editor", () => {
  it("lists in the sidebar and its skeleton only the pages an editor can open", async () => {
    const { queryClient, unmount } = await renderAsEditor(ROUTES.ADMIN.INDEX)
    const navigation = within(screen.getByRole("navigation", { name: sidebarMessages.navigationLabel }))

    expect(navigation.getAllByRole("link").map((link) => link.textContent)).toStrictEqual(EDITOR_PAGES)
    expect(navigation.queryByText(sidebarMessages.groups.catalog)).toBeNull()

    unmount()
    const { container } = renderSkeleton({ queryClient, ui: <AdminPending /> })

    expect(container.querySelectorAll(".h-8.items-center.px-2")).toHaveLength(EDITOR_PAGES.length)
  })

  it("offers in the command palette only the pages, actions and recent entries an editor can open", async () => {
    globalThis.localStorage.setItem(
      SEARCH.RECENT_COMMANDS.STORAGE_KEY,
      JSON.stringify([
        { detail: "", group: "pages", title: "Orders", to: ROUTES.ADMIN.ORDERS },
        { detail: "", group: "pages", title: "Settings", to: ROUTES.ADMIN.SETTINGS },
      ]),
    )
    const { user } = await renderAsEditor(ROUTES.ADMIN.INDEX)

    await user.click(screen.getByRole("button", { name: paletteMessages.admin.title }))
    const items = within(await screen.findByRole("dialog"))
      .getAllByRole("menuitem")
      .map((item) => item.textContent)

    expect(items).toContain("Settings")
    expect(items).toContain(coursesNavigation.command.newCourse)
    expect(items).not.toContain("Orders")
    expect(items.filter((item) => STAFF_ONLY_PAGES.some((page) => item.startsWith(page)))).toStrictEqual([])
  })

  it("shows an editor the dashboard of the courses and the newsletter, its lone panel full width, in the page and its skeleton", async () => {
    const { queryClient, unmount } = await renderAsEditor(ROUTES.ADMIN.INDEX)
    const progress = await screen.findByRole("heading", { level: 2, name: dashboardCoursesMessages.progress.title })

    expect(progress).toBeVisible()
    expect(progress.closest("[data-slot=card]")?.parentElement?.children).toHaveLength(1)

    for (const name of [dashboardCoursesMessages.newLearners, dashboardNewsletterMessages.newSubscribers]) {
      expect(screen.getByRole("link", { name })).toBeVisible()
    }

    for (const name of [
      dashboardPaymentsMessages.netRevenue,
      dashboardPaymentsMessages.paidOrders,
      dashboardAuthMessages.signups.title,
      paymentsNavigation.dashboard.orders,
    ]) {
      expect(screen.queryByRole("link", { name })).toBeNull()
    }

    for (const name of [
      dashboardPaymentsMessages.revenue.title,
      dashboardAuthMessages.signups.title,
      dashboardMessages.users.title,
      dashboardMessages.activity.title,
    ]) {
      expect(screen.queryByRole("heading", { name })).toBeNull()
    }

    unmount()
    const { container } = renderSkeleton({ queryClient, ui: <AdminDashboardPending /> })

    expect(container.querySelectorAll(".gap-px > div")).toHaveLength(2)
    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })

  it("shows an editor their own settings without the business section, in the page and its skeleton", async () => {
    const { queryClient, unmount } = await renderAsEditor(`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.BUSINESS}`)

    expect(screen.queryByRole("tab", { name: settingsMessages.sections.business.title })).toBeNull()
    expect(screen.queryByRole("heading", { name: adminSettingsMessages.logo.title })).toBeNull()
    expect(screen.getByRole("tab", { name: settingsMessages.sections.profile.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("heading", { name: securityMessages.name.title })).toBeVisible()

    unmount()
    const { container } = renderSkeleton({ queryClient, ui: <AdminSettingsPending /> })

    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })
})
