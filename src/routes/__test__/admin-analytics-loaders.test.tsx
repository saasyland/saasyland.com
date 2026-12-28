import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"

import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

describe("admin analytics loader", () => {
  it("reads every section for the period in the address", async () => {
    const router = await openPage({
      account: { role: AUTH.ROLE.ADMIN },
      path: `${ROUTES.ADMIN.ANALYTICS}?range=${TIME_SERIES.RANGE.LAST_7_DAYS}`,
    })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(buyerRetentionQuery.queryKey)?.rows).toHaveLength(12)
    expect(queryClient.getQueryData(trafficQuery({ range: TIME_SERIES.RANGE.LAST_7_DAYS }).queryKey)).toHaveProperty(
      "outcome",
      READ_OUTCOME.READY,
    )
  })

  it("stops an editor before the page or its data loads", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path: ROUTES.ADMIN.ANALYTICS })

    expect(router.state.matches).toStrictEqual([])
    expect(router.options.context.queryClient.getQueryState(buyerRetentionQuery.queryKey)).toBeUndefined()
  })
})
