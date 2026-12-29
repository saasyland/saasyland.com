import { describe, expect, it, vi } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

const MENU_ENTRIES = [
  ...ADMIN_NAVIGATION.GROUPS.flatMap(({ items }) => items),
  ...ADMIN_NAVIGATION.COMMAND_ACTIONS,
  ...ADMIN_NAVIGATION.DASHBOARD_ACTIONS,
].filter(({ to }) => to.startsWith(ROUTES.ADMIN.INDEX))

const GUARDED_ROUTES = [
  ROUTES.ADMIN.INDEX,
  ROUTES.ADMIN.ANALYTICS,
  "/admin/blog/",
  ROUTES.ADMIN.BLOG.POST,
  ROUTES.ADMIN.COURSES.INDEX,
  ROUTES.ADMIN.COURSES.CREATE,
  "/admin/discounts/",
  ROUTES.ADMIN.NEWSLETTER.INDEX,
  "/admin/newsletter_/compose",
  "/admin/orders/",
  ROUTES.ADMIN.ORDERS.ORDER,
  "/admin/products/",
  ROUTES.ADMIN.USERS.INDEX,
  "/admin/users/",
  ROUTES.ADMIN.USERS.USER,
  ROUTES.ADMIN.USERS.AUDIT_LOG,
  ROUTES.ADMIN.USERS.CUSTOMERS,
]

describe("the admin pages an editor loads", () => {
  it("guards every admin page but the dashboard and the settings, which need only the console's own permission", () => {
    const routes: unknown[] = Object.values(getRouter().routesById)
    const guarded = routes
      .map((route) => testingZodSchemas.routeOptions.parse(route))
      .filter(({ options }) => typeof options?.beforeLoad === "function")
      .map(({ id }) => id)
      .filter((id) => id.startsWith(ROUTES.ADMIN.INDEX))

    expect(new Set(guarded)).toStrictEqual(new Set(GUARDED_ROUTES))
  })

  it.each(MENU_ENTRIES.filter(({ permission }) => hasPermission({ permission, role: AUTH.ROLE.EDITOR })))(
    "opens $to, which the menus show to an editor",
    async ({ to }) => {
      const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: to })

      expect(leafMatch(router).status).toBe("success")
    },
  )

  it.each(MENU_ENTRIES.filter(({ permission }) => !hasPermission({ permission, role: AUTH.ROLE.EDITOR })))(
    "stops an editor at $to, which the menus hide from one",
    async ({ to }) => {
      const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: to })

      expect(router.state.matches).toStrictEqual([])
    },
  )

  it.each([ROUTES.ADMIN.USERS.ALL, ROUTES.ADMIN.USERS.AUDIT_LOG, ROUTES.ADMIN.USERS.INVITATIONS, `${ROUTES.ADMIN.USERS.INDEX}/someone`])(
    "stops an editor at %s before the page or its data loads",
    async (path) => {
      const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path })

      expect(router.state.matches).toStrictEqual([])
    },
  )

  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.SETTINGS])("stops a customer at %s", async (path) => {
    const router = await openPage({ account: {}, path })

    expect(router.state.matches).toStrictEqual([])
  })

  it("reads only the dashboard data an editor may see", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: ROUTES.ADMIN.INDEX })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(courseProgressQuery.queryKey)).toStrictEqual({ learners: 0, rows: [] })
    expect(queryClient.getQueryState(getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }).queryKey)).toBeUndefined()
    expect(queryClient.getQueryState(revenueQuery().queryKey)).toBeUndefined()
  })

  it("opens an editor's settings without the business profile", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: ROUTES.ADMIN.SETTINGS })

    expect(leafMatch(router).status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(businessProfileQuery.queryKey)).toBeUndefined()
  })
})
