import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

describe("admin discounts loader", () => {
  it("reads the discount codes from Polar", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.DISCOUNTS })
    const { queryClient } = router.options.context
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(queryClient.getQueryData(polarDiscountsQuery.queryKey)).toStrictEqual({ discounts: [], outcome: READ_OUTCOME.READY })
  })

  it("opens the page without waiting for Polar, which streams the codes in after", async () => {
    vi.spyOn(polarDiscountsQuery, "queryFn").mockReturnValue(Promise.withResolvers<never>().promise)

    const router = await openPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.DISCOUNTS })

    expect(leafMatch(router).status).toBe("success")
    expect(router.options.context.queryClient.getQueryState(polarDiscountsQuery.queryKey)).toHaveProperty("status", "pending")
  })
})
