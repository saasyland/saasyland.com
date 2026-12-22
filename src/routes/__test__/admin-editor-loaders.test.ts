import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES, hasPermission } from "~/src/integrations/better-auth/auth.access"

import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { ADMIN_COMMAND_ACTIONS, ADMIN_DASHBOARD_ACTIONS, ADMIN_NAVIGATION } from "~/src/data/navigation"

import { blogPostsQuery } from "~/src/lib/blog-posts"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const EDITOR = createAuthSessionFixture({ role: ROLE_CODES.EDITOR })

const routeSchema = zod.object({ id: zod.string(), options: zod.object({ beforeLoad: zod.unknown().optional() }).optional() })

const MENU_ENTRIES = [...ADMIN_NAVIGATION.flatMap(({ items }) => items), ...ADMIN_COMMAND_ACTIONS, ...ADMIN_DASHBOARD_ACTIONS].filter(
  ({ to }) => to.startsWith(ROUTES.ADMIN.INDEX),
)

const GUARDED_ROUTES = [
  "/admin",
  "/admin/analytics",
  "/admin/blog/",
  "/admin/blog/$slug",
  "/admin/courses",
  "/admin/courses/create",
  "/admin/discounts/",
  "/admin/newsletter",
  "/admin/newsletter_/compose",
  "/admin/orders/",
  "/admin/orders/$orderId",
  "/admin/products/",
  "/admin/users",
  "/admin/users/",
  "/admin/users/$userId",
  "/admin/users/audit-log",
  "/admin/users/customers",
]

afterEach(() => vi.restoreAllMocks())

describe("the admin pages an editor loads", () => {
  it("guards every admin page but the dashboard and the settings, which need only the console's own permission", () => {
    const routes: unknown[] = Object.values(getRouter().routesById)
    const guarded = routes.map((route) => routeSchema.parse(route)).filter(({ options }) => typeof options?.beforeLoad === "function")

    expect(
      guarded
        .map(({ id }) => id)
        .filter((id) => id.startsWith("/admin"))
        .toSorted((left, right) => left.localeCompare(right)),
    ).toStrictEqual(GUARDED_ROUTES)
  })

  it.each(MENU_ENTRIES)("opens $to for an editor only when the menus show it to one", async ({ permission, to }) => {
    vi.spyOn(blogPostsQuery, "queryFn").mockResolvedValue([])
    const router = await loadAsAdmin({ path: to, session: EDITOR })

    expect(router.state.matches.length > 0).toBe(hasPermission({ permission, role: ROLE_CODES.EDITOR }))
  })

  it.each([ROUTES.ADMIN.USERS.ALL, ROUTES.ADMIN.USERS.AUDIT_LOG, ROUTES.ADMIN.USERS.INVITATIONS, `${ROUTES.ADMIN.USERS.INDEX}/someone`])(
    "stops an editor at %s before the page or its data loads",
    async (path) => {
      const router = await loadAsAdmin({ path, session: EDITOR })

      expect(router.state.matches).toStrictEqual([])
    },
  )

  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.SETTINGS])("opens %s for an editor", async (path) => {
    const router = await loadAsAdmin({ path, session: EDITOR })

    expect(leafRouteMatch(router)?.status).toBe("success")
  })

  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.SETTINGS])("stops a customer at %s", async (path) => {
    const router = await loadAsAdmin({ path, session: createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }) })

    expect(router.state.matches).toStrictEqual([])
  })

  it("prefetches only the dashboard data an editor may read", async () => {
    vi.spyOn(courseProgressQuery, "queryFn")
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.INDEX, session: EDITOR })
    const cached = router.options.context.queryClient
    await vi.waitFor(() => {
      expect(cached.isFetching()).toBe(0)
    })

    expect(courseProgressQuery.queryFn).toHaveBeenCalledOnce()
    expect(cached.getQueryState(getUsersPageQuery().queryKey)).toBeUndefined()
    expect(cached.getQueryState(revenueQuery().queryKey)).toBeUndefined()
  })

  it("loads an editor's settings without the business profile", async () => {
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.SETTINGS, session: EDITOR })

    expect(leafRouteMatch(router)?.status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(businessProfileQuery.queryKey)).toBeUndefined()
  })
})
