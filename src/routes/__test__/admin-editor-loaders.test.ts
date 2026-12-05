import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getUsersQuery } from "~/src/modules/user/use-cases/get-users"

import { loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const EDITOR = createAuthSessionFixture({ role: ROLE_CODES.EDITOR })

const staticDataSchema = zod.object({ permission: zod.unknown().optional() })

const routeSchema = zod.object({
  id: zod.string(),
  options: zod.object({ beforeLoad: zod.unknown().optional(), staticData: staticDataSchema.optional() }),
})

const GUARDED_ROUTES = [
  "/_site/_marketing/preview/landing",
  "/admin/analytics",
  "/admin/blog/",
  "/admin/courses",
  "/admin/courses/create",
  "/admin/discounts/",
  "/admin/newsletter",
  "/admin/newsletter_/compose",
  "/admin/orders/",
  "/admin/orders/$orderId",
  "/admin/products/",
  "/admin/users",
  "/admin/users/$userId",
  "/admin/users/audit-log",
  "/admin/users/customers",
]

beforeEach(() => {
  vi.spyOn(auth.api, "listUserAccounts").mockResolvedValue([])
})

afterEach(() => vi.restoreAllMocks())

describe("the admin pages an editor loads", () => {
  it("guards in beforeLoad every admin page that names the statement it needs", () => {
    const routes: unknown[] = Object.values(getRouter().routesById)
    const guarded = routes.map((route) => routeSchema.parse(route)).filter(({ options }) => options.staticData?.permission !== undefined)

    expect(guarded.map(({ id }) => id).toSorted((left, right) => left.localeCompare(right))).toStrictEqual(GUARDED_ROUTES)
    for (const { options } of guarded) {
      expect(options.beforeLoad).toBeTypeOf("function")
    }
  })

  it.each([ROUTES.ADMIN.USERS.ALL, ROUTES.ADMIN.USERS.AUDIT_LOG, ROUTES.ADMIN.USERS.INVITATIONS, `${ROUTES.ADMIN.USERS.INDEX}/someone`])(
    "stops an editor at %s before the page or its data loads",
    async (path) => {
      const router = await loadAsAdmin(path, EDITOR)

      expect(router.state.matches).toStrictEqual([])
    },
  )

  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.SETTINGS])("opens %s for an editor", async (path) => {
    const router = await loadAsAdmin(path, EDITOR)

    expect(router.state.matches.at(-1)?.status).toBe("success")
  })

  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.SETTINGS])("stops a customer at %s", async (path) => {
    const router = await loadAsAdmin(path, createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    expect(router.state.matches).toStrictEqual([])
  })

  it("prefetches only the dashboard data an editor may read", async () => {
    vi.spyOn(courseProgressQuery, "queryFn")
    const router = await loadAsAdmin(ROUTES.ADMIN.INDEX, EDITOR)
    const cached = router.options.context.queryClient
    await vi.waitFor(() => {
      expect(cached.isFetching()).toBe(0)
    })

    expect(courseProgressQuery.queryFn).toHaveBeenCalledOnce()
    expect(cached.getQueryState(getUsersQuery.queryKey)).toBeUndefined()
    expect(cached.getQueryState(revenueQuery().queryKey)).toBeUndefined()
  })

  it("loads an editor's settings without the business profile", async () => {
    const router = await loadAsAdmin(ROUTES.ADMIN.SETTINGS, EDITOR)

    expect(router.state.matches.at(-1)?.status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(businessProfileQuery.queryKey)).toBeUndefined()
  })
})
