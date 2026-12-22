import { screen } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { Route as UsersLayoutRoute } from "~/src/routes/admin.users"
import { Route as UsersRoute } from "~/src/routes/admin.users.all"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"
import { adminQueryClient, breadcrumbDividers, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminBreadcrumbs } from "~/src/presentation/components/custom/admin/admin-breadcrumbs"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUserProfilePending } from "~/src/presentation/components/custom/admin/users/admin-user-profile-pending"
import { AdminUsersAllPending } from "~/src/presentation/components/custom/admin/users/admin-users-all-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import pagesAdminUsersMessages from "~/messages/en-US/pages.admin.users.json"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("@tanstack/react-router"), async (importOriginal) => {
  const { memo } = await import("react")

  return { ...(await importOriginal()), Outlet: memo(() => null) }
})

vi.mock(import("~/src/hooks/use-mobile"), () => ({ useIsMobile: () => false }))

afterEach(() => vi.restoreAllMocks())

describe("admin users", () => {
  it("displays an unrecognized role without inventing a translated label", () => {
    const user = Object.assign(adminUser(), { role: "external-role" })
    const queryClient = adminQueryClient()
    queryClient.setQueryData(getUsersPageQuery().queryKey, { pendingVerification: 0, rows: [user], total: 1 })
    renderAdminPage({ Page: UsersRoute.options.component, queryClient })

    expect(screen.getByText("external-role")).toBeVisible()
  })

  it.each(["/admin/users/all", "/admin/users", "/admin/users/ada"])("selects the users tab from %s", (path) => {
    renderAdminPage({ Page: UsersLayoutRoute.options.component, path })

    expect(screen.getByRole("heading", { name: pagesAdminUsersMessages.title })).toBeVisible()
    expect(screen.getByRole("tab", { name: navigationAuthMessages.userTabs.allUsers })).toHaveAttribute("aria-selected", "true")
    expect(screen.getAllByRole("tab").map((link) => link.getAttribute("href"))).toContain("/admin/users/all")
  })

  it("loads a users tab's page when the pointer rests on it or it takes focus", async () => {
    const { router } = renderAdminPage({ Page: UsersLayoutRoute.options.component, path: "/admin/users/all" })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    const user = userEvent.setup({ delay: null })
    const allUsers = screen.getByRole("tab", { name: navigationAuthMessages.userTabs.allUsers })

    await user.hover(allUsers)
    allUsers.focus()

    expect(preloadRoute).toHaveBeenNthCalledWith(1, { to: "/admin/users/all" })
    expect(preloadRoute).toHaveBeenNthCalledWith(2, { to: "/admin/users/all" })
  })
})

describe("admin users skeletons", () => {
  it.each([
    ["/admin/users", AdminPending, AdminUsersAllPending],
    ["/pl-PL/admin/users/all", AdminPending, AdminUsersAllPending],
    ["/admin/users/all", AdminUsersPending, AdminUsersAllPending],
    ["/ja-JP/admin/users/ada", AdminUsersPending, AdminUserProfilePending],
    ["/admin/users/ada", AdminUsersPending, AdminUserProfilePending],
  ])("renders the skeleton of the page at %s", (path, Layout, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("draws the header and the tabs of Users when the console opens at one of its pages", () => {
    const router = createTestRouter({ path: "/admin/users/all", routeTree })
    const users = renderWithRouter({ router, ui: <AdminUsersPending /> })
    const section = users.container.innerHTML
    users.unmount()
    const { container } = renderWithRouter({ router, ui: <AdminPending /> })

    expect(container.innerHTML).toContain(section)
  })

  it("names the user management sub-page at /admin/users/all in the breadcrumbs", () => {
    renderAdminPage({ Page: AdminBreadcrumbs, path: "/admin/users/all" })

    expect(screen.getByRole("link", { name: navigationAuthMessages.admin.userManagement })).toHaveAttribute("href", "/admin/users")
    expect(screen.getByText(navigationAuthMessages.userTabs.allUsers)).toHaveAttribute("aria-current", "page")
  })

  it("draws the breadcrumb trail of /pl-PL/admin/users/all", () => {
    const { container } = renderWithRouter({
      router: createTestRouter({ path: "/pl-PL/admin/users/all", routeTree }),
      ui: <AdminPending />,
    })

    expect(breadcrumbDividers(container)).toHaveLength(2)
  })
})
