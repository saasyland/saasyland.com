import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"

import { expectLocalizedAdminPage, expectPrefetched, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { ROUTES } from "~/src/routes"

afterEach(() => vi.restoreAllMocks())

describe("admin analytics route loaders", () => {
  it("loads localized metadata for an authorized administrator at /admin/analytics", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/analytics" }))
  })

  it("starts the queries of every section for the period in the address", async () => {
    const traffic = trafficQuery({ range: TIME_RANGE.LAST_7_DAYS })
    vi.spyOn(buyerRetentionQuery, "queryFn").mockResolvedValue({ rows: [] })
    const router = await loadAsAdmin({ path: "/admin/analytics?range=7d" })

    await vi.waitFor(() => {
      expectPrefetched({ data: { rows: [] }, query: buyerRetentionQuery, router })
    })
    await vi.waitFor(() => {
      expect(router.options.context.queryClient.getQueryData(traffic.queryKey)).toHaveProperty("outcome", READ_OUTCOME.READY)
    })
  })

  it("stops an editor at /admin/analytics before the page or its data loads", async () => {
    vi.spyOn(buyerRetentionQuery, "queryFn")
    const router = await loadAsAdmin({ path: ROUTES.ADMIN.ANALYTICS, session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

    expect(router.state.matches).toStrictEqual([])
    expect(buyerRetentionQuery.queryFn).not.toHaveBeenCalled()
  })
})
