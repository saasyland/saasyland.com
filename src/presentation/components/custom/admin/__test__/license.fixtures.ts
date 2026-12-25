import type { QueryClient } from "@tanstack/react-query"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { LICENSE_STATUS, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"
import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"

export const seedLicenseQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(userLicenseQuery({ userId: adminUser().id }).queryKey, { license: undefined })
  queryClient.setQueryData(userWithdrawalsQuery({ userId: adminUser().id }).queryKey, { rows: [] })
  queryClient.setQueryData(unlicensedOrdersQuery.queryKey, { rows: [] })
  queryClient.setQueryData(userActivationsQuery({ userIds: [adminUser().id] }).queryKey, {
    machines: [{ activations: [], limit: 3, outcome: READ_OUTCOME.READY, userId: adminUser().id }],
  })
  queryClient.setQueryData(licenseCountsQuery.queryKey, {
    rows: LICENSE_TIERS.map((tier) => ({
      [LICENSE_STATUS.ACTIVE]: 0,
      [LICENSE_STATUS.REFUNDED]: 0,
      [LICENSE_STATUS.REVOKED]: 0,
      id: tier,
      tier,
    })),
  })
}
