import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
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

import { openPage } from "~/src/lib/testing/lib/page"

import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

describe("admin dashboard loader", () => {
  it("starts every query the dashboard reads, and fills the streamed figures, charts and panels once they arrive", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.INDEX })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(courseProgressQuery.queryKey)).toStrictEqual({ learners: 0, rows: [] })
    expect(queryClient.getQueryData(revenueQuery().queryKey)).toStrictEqual({ bucket: TIME_SERIES.BUCKET.DAY, currencies: [] })
    expect(queryClient.getQueryData(userSignupsQuery().queryKey)).toMatchObject({
      bucket: TIME_SERIES.BUCKET.DAY,
      previous: { total: 0 },
      total: 0,
    })
    expect(queryClient.getQueryData(newLearnersQuery().queryKey)).toStrictEqual({ current: 0, previous: 0 })
    expect(queryClient.getQueryData(newSubscribersQuery().queryKey)).toStrictEqual({ current: 0, previous: 0 })
    expect(queryClient.getQueryData(getAuditLogPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }).queryKey)).toMatchObject({
      rows: [],
      total: 0,
    })
    expect(queryClient.getQueryData(getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }).queryKey)).toMatchObject({
      rows: [],
      total: 0,
    })
  })

  it("reads the figures and charts of the period the address names", async () => {
    const router = await openPage({
      account: { role: AUTH.ROLE.ADMIN },
      path: `${ROUTES.ADMIN.INDEX}?period=${TIME_SERIES.RANGE.LAST_7_DAYS}`,
    })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(revenueQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }).queryKey)).toStrictEqual({
      bucket: TIME_SERIES.BUCKET.DAY,
      currencies: [],
    })
    expect(queryClient.getQueryState(revenueQuery().queryKey)).toBeUndefined()
  })
})

describe("admin settings loader", () => {
  it("reads the sessions, the sign-in methods and the business profile before the page renders", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.SETTINGS })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(getActiveSessionsQuery.queryKey)).toStrictEqual([])
    expect(queryClient.getQueryData(listAccountsQuery.queryKey)).toStrictEqual([])
    expect(queryClient.getQueryData(businessProfileQuery.queryKey)).toStrictEqual({
      address: "",
      logo: null,
      name: APP_NAME,
      supportEmail: CONTACT_EMAIL,
    })
  })
})
