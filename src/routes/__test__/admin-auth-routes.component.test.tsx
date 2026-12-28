import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import type { User } from "~/src/modules/user/user.types"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { breadcrumbDividers } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUserProfilePending } from "~/src/presentation/components/custom/admin/users/admin-user-profile-pending"
import { AdminUsersAllPending } from "~/src/presentation/components/custom/admin/users/admin-users-all-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import adminMessages from "~/messages/en-US/pages.admin.json"
import usersMessages from "~/messages/en-US/pages.admin.users.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const USER_PROFILE = `${ROUTES.ADMIN.USERS.INDEX}/ada`

const renderUsers = ({
  path = ROUTES.ADMIN.USERS.ALL,
  user = adminUser(),
}: { readonly path?: string; readonly user?: User["select"] } = {}) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path,

    seed: (queryClient) => {
      queryClient.setQueryData(getUsersPageQuery().queryKey, { pendingVerification: 0, readAt: fixtureDate, rows: [user], total: 1 })
    },
  })

describe("admin users", () => {
  it("displays an unrecognized role without inventing a translated label", async () => {
    await renderUsers({ user: Object.assign(adminUser(), { role: "external-role" }) })

    expect(screen.getByText("external-role")).toBeVisible()
  })

  it.each([ROUTES.ADMIN.USERS.INDEX, ROUTES.ADMIN.USERS.ALL])("opens the list of all users from %s", async (path) => {
    const { router } = await renderUsers({ path })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.USERS.ALL)
    expect(screen.getByRole("heading", { level: 1, name: usersMessages.title })).toBeVisible()

    const allUsers = screen.getByRole("tab", { name: navigationAuthMessages.userTabs.allUsers })

    expect(allUsers).toHaveAttribute("aria-selected", "true")
    expect(allUsers).toHaveAttribute("href", ROUTES.ADMIN.USERS.ALL)
  })

  it("names the list of all users in the breadcrumbs", async () => {
    await renderUsers()
    const breadcrumbs = within(screen.getByRole("navigation", { name: adminMessages.components.breadcrumbs.home }))

    expect(breadcrumbs.getByRole("link", { name: navigationAuthMessages.admin.userManagement })).toHaveAttribute(
      "href",
      ROUTES.ADMIN.USERS.INDEX,
    )
    expect(breadcrumbs.getByText(navigationAuthMessages.userTabs.allUsers)).toHaveAttribute("aria-current", "page")
  })

  it("loads a users tab's page when the pointer rests on it or it takes focus", async () => {
    const { router, user } = await renderUsers()
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    const allUsers = screen.getByRole("tab", { name: navigationAuthMessages.userTabs.allUsers })

    await user.hover(allUsers)
    allUsers.focus()

    expect(preloadRoute).toHaveBeenNthCalledWith(1, { to: ROUTES.ADMIN.USERS.ALL })
    expect(preloadRoute).toHaveBeenNthCalledWith(2, { to: ROUTES.ADMIN.USERS.ALL })
  })
})

describe("admin users skeletons", () => {
  it.each([
    [ROUTES.ADMIN.USERS.INDEX, AdminPending, AdminUsersAllPending],
    [localizePathname({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.ADMIN.USERS.ALL }), AdminPending, AdminUsersAllPending],
    [ROUTES.ADMIN.USERS.ALL, AdminUsersPending, AdminUsersAllPending],
    [localizePathname({ locale: I18N.SUPPORTED_LOCALE.JA_JP, pathname: USER_PROFILE }), AdminUsersPending, AdminUserProfilePending],
    [USER_PROFILE, AdminUsersPending, AdminUserProfilePending],
  ])("renders the skeleton of the page at %s", (path, Layout, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("draws the header and the tabs of Users when the console opens at one of its pages", () => {
    const router = createTestRouter({ path: ROUTES.ADMIN.USERS.ALL, routeTree })
    const users = renderWithRouter({ router, ui: <AdminUsersPending /> })
    const section = users.container.innerHTML
    users.unmount()
    const { container } = renderWithRouter({ router, ui: <AdminPending /> })

    expect(container.innerHTML).toContain(section)
  })

  it("draws the breadcrumb trail of a localized page of Users", () => {
    const path = localizePathname({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.ADMIN.USERS.ALL })
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <AdminPending /> })

    expect(breadcrumbDividers(container)).toHaveLength(2)
  })
})
