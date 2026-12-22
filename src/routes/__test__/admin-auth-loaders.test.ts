import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { listInvitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { getUserQuery } from "~/src/modules/user/use-cases/get-user"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { user } from "~/src/modules/user/user.schema"

import {
  EMPTY_PAGE,
  expectLocalizedAdminPage,
  expectPrefetched,
  expectPrefetchedPage,
  loadAsAdmin,
} from "~/src/routes/__test__/fixtures/admin-router"
import { Route as UsersIndexRoute } from "~/src/routes/admin.users.index"

import { ROUTES } from "~/src/routes"

afterEach(() => vi.restoreAllMocks())

describe("admin user route loaders", () => {
  it("loads localized metadata for an authorized administrator at /admin/users/all", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/users/all" }))
  })

  it("populates required query data before rendering /admin/users/all", async () => {
    expectPrefetchedPage({
      data: { ...EMPTY_PAGE, pendingVerification: 0 },
      queryKey: getUsersPageQuery().queryKey,
      router: await loadAsAdmin({ path: "/admin/users/all" }),
    })
  })

  it("loads localized metadata and the open invitations before rendering /admin/users/invitations", async () => {
    await db.delete(invitation)
    vi.spyOn(listInvitationsQuery, "queryFn")

    const router = await loadAsAdmin({ path: "/admin/users/invitations" })

    expectLocalizedAdminPage(router)
    expectPrefetched({ data: [], query: listInvitationsQuery, router })
  })

  it("loads localized metadata and the first page of the audit log before rendering /admin/users/audit-log", async () => {
    await db.delete(auditLog)

    const router = await loadAsAdmin({ path: "/admin/users/audit-log" })

    expectLocalizedAdminPage(router)
    expectPrefetchedPage({ data: EMPTY_PAGE, queryKey: getAuditLogPageQuery().queryKey, router })
  })

  it("titles a user's profile after them and loads their account and sessions", async () => {
    await db.delete(user)
    await db.insert(user).values({ email: "grace@example.test", id: "grace", name: "Grace Hopper", role: ROLE_CODES.CUSTOMER })

    const router = await loadAsAdmin({ path: "/admin/users/grace" })

    expect(leafRouteMatch(router)?.loaderData).toStrictEqual({
      locale: "en-US",
      pathname: "/admin/users/grace",
      title: "Grace Hopper",
    })
    expect(router.options.context.queryClient.getQueryData(getUserQuery({ userId: "grace" }).queryKey)).toHaveProperty(
      "name",
      "Grace Hopper",
    )
    expect(router.options.context.queryClient.getQueryData(listUserSessionsQuery({ userId: "grace" }).queryKey)).toStrictEqual([])
  })

  it("answers a profile of a user who does not exist with not found", async () => {
    await db.delete(user)

    const router = await loadAsAdmin({ path: "/admin/users/missing" })

    expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
  })

  it("redirects the users index to the complete user list", () => {
    const allUsers: unknown = expect.objectContaining({ to: ROUTES.ADMIN.USERS.ALL })

    expect(UsersIndexRoute.options.beforeLoad).toThrow(expect.objectContaining({ options: allUsers }))
  })
})
