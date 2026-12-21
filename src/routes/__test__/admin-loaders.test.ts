import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { EMPTY_PAGE, expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"

afterEach(() => vi.restoreAllMocks())

describe("admin route loaders", () => {
  it.each(["/admin", "/admin/settings"])("loads localized metadata for an authorized administrator at %s", async (path) => {
    expectLocalizedAdminPage(await loadAsAdmin({ path }))
  })

  it("starts every query /admin reads, and fills the streamed figures, charts and panels once they arrive", async () => {
    vi.spyOn(courseProgressQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin" })
    const cached = router.options.context.queryClient
    await vi.waitFor(() => {
      expect(cached.isFetching()).toBe(0)
    })
    expectPrefetched({ data: { learners: 0, rows: [] }, query: courseProgressQuery, router })

    expect(cached.getQueryData(revenueQuery().queryKey)).toStrictEqual({ bucket: TIME_BUCKET.DAY, currencies: [] })
    expect(cached.getQueryData(userSignupsQuery().queryKey)).toMatchObject({ bucket: TIME_BUCKET.DAY, previous: { total: 0 }, total: 0 })
    expect(cached.getQueryData(newLearnersQuery().queryKey)).toStrictEqual({ current: 0, previous: 0 })
    expect(cached.getQueryData(newSubscribersQuery().queryKey)).toStrictEqual({ current: 0, previous: 0 })
    expect(cached.getQueryData(getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }).queryKey)).toStrictEqual(EMPTY_PAGE)
    expect(cached.getQueryData(getUsersPageQuery({ pageSize: PREVIEW_PAGE_SIZE }).queryKey)).toMatchObject(EMPTY_PAGE)
  })

  it("reads the figures and charts of the period the address names", async () => {
    const router = await loadAsAdmin({ path: `/admin?period=${TIME_RANGE.LAST_7_DAYS}` })
    const cached = router.options.context.queryClient
    await vi.waitFor(() => {
      expect(cached.isFetching()).toBe(0)
    })

    expect(cached.getQueryData(revenueQuery({ period: TIME_RANGE.LAST_7_DAYS }).queryKey)).toStrictEqual({
      bucket: TIME_BUCKET.DAY,
      currencies: [],
    })
    expect(cached.getQueryData(revenueQuery().queryKey)).toBeUndefined()
  })

  it("populates required query data before rendering /admin/settings", async () => {
    vi.spyOn(getActiveSessionsQuery, "queryFn")
    vi.spyOn(listAccountsQuery, "queryFn")
    vi.spyOn(businessProfileQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/settings" })
    expectPrefetched({ data: [], query: getActiveSessionsQuery, router })
    expectPrefetched({ data: [], query: listAccountsQuery, router })
    expectPrefetched({
      data: { address: "", logo: null, name: APP_NAME, supportEmail: CONTACT_EMAIL },
      query: businessProfileQuery,
      router,
    })
  })
})
