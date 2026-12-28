import type { QueryClient } from "@tanstack/react-query"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import type { User } from "~/src/modules/user/user.types"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"

export const adminUser = (overrides: Partial<User["select"]> = {}): User["select"] => ({
  banExpires: null,
  banReason: null,
  banned: false,
  createdAt: fixtureDate,
  email: "ada@example.com",
  emailVerified: true,
  id: "ada",
  image: null,
  name: "Ada Lovelace",
  role: AUTH.ROLE.CUSTOMER,
  timezone: "Europe/Warsaw",
  twoFactorEnabled: false,
  updatedAt: fixtureDate,
  ...overrides,
})

export const adminBusinessProfile = (overrides: Partial<BusinessProfile["detail"]> = {}): BusinessProfile["detail"] => ({
  address: "1 Example Street\n00-001 Warsaw",
  logo: null,
  name: "Example Ltd",
  supportEmail: "support@example.test",
  ...overrides,
})

export const seedAuthQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(businessProfileQuery.queryKey, adminBusinessProfile())
  queryClient.setQueryData(getUsersPageQuery().queryKey, {
    pendingVerification: 0,
    readAt: fixtureDate,
    rows: [adminUser()],
    total: 1,
  })
  queryClient.setQueryData(getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }).queryKey, {
    pendingVerification: 0,
    readAt: fixtureDate,
    rows: [adminUser()],
    total: 1,
  })
  queryClient.setQueryData(getActiveSessionsQuery.queryKey, [])
  queryClient.setQueryData(listAccountsQuery.queryKey, [
    { createdAt: fixtureDate, id: "ada-credential", providerId: AUTH.PROVIDER.CREDENTIAL },
  ])
  const series = timeSeries({ now: fixtureDate, range: TIME_SERIES.DEFAULT_PERIOD })
  queryClient.setQueryData(userSignupsQuery().queryKey, {
    bucket: series.bucket,
    points: pointsOf({ series, values: new Map() }),
    previous: {
      points: pointsOf({ series: previousTimeSeries({ now: fixtureDate, range: TIME_SERIES.DEFAULT_PERIOD }), values: new Map() }),
      total: 0,
    },
    total: 0,
  })
  queryClient.setQueryData(getAuditLogPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW }).queryKey, {
    readAt: fixtureDate,
    rows: [],
    total: 0,
  })
}
