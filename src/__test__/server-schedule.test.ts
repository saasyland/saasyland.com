import { describe, expect, it, vi } from "vite-plus/test"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { SCHEDULE } from "~/src/modules/_core/constants/schedule"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"

import { setPolarProductPrice } from "~/src/lib/testing/mocks/polar"

import worker from "~/src/server"

const starCountRefresh = vi.hoisted(() => vi.fn<() => Promise<void>>())

vi.mock(import("~/src/integrations/github/github.stars"), async (importOriginal) => ({
  ...(await importOriginal()),
  refreshStarCount: starCountRefresh,
}))

const RAISED_CORE_AMOUNT = 29_900

const scheduledEvent = (cron: string): ScheduledController => ({ cron, noRetry: vi.fn<() => void>(), scheduledTime: Date.now() })

describe("the scheduled runs of the Worker", () => {
  it("refreshes the star count on the schedule that cloudflare.config.ts gives it, and on no other", async () => {
    starCountRefresh.mockReset().mockResolvedValue()

    await worker.scheduled(scheduledEvent(SCHEDULE.REFRESH.CRON))

    expect(starCountRefresh).toHaveBeenCalledOnce()

    await worker.scheduled(scheduledEvent("*/5 * * * *"))

    expect(starCountRefresh).toHaveBeenCalledOnce()
    expect(readWorker(ENVIRONMENT.NAME.PRODUCTION).triggers).toStrictEqual([{ schedule: SCHEDULE.REFRESH.CRON, type: "scheduled" }])
  })

  it("refreshes the Polar price snapshot on the schedule that cloudflare.config.ts gives it, and on no other", async () => {
    const productId = POLAR_PRODUCT_IDS[LICENSE.TIER.CORE]
    const storedAmount = async () => {
      const snapshot = await readPriceSnapshot()

      return snapshot?.products.find(({ id }) => id === productId)?.amount
    }
    const stored = await refreshPriceSnapshot()
    setPolarProductPrice({ amount: RAISED_CORE_AMOUNT, productId })

    await worker.scheduled(scheduledEvent("*/5 * * * *"))

    await expect(storedAmount()).resolves.toBe(stored.products.find(({ id }) => id === productId)?.amount)

    await worker.scheduled(scheduledEvent(SCHEDULE.REFRESH.CRON))

    await expect(storedAmount()).resolves.toBe(RAISED_CORE_AMOUNT)
  })

  it("runs every task of a schedule when one fails, logs that one with its schedule, and reports the run as failed", async () => {
    const failure = new Error("GitHub is unavailable")
    starCountRefresh.mockRejectedValueOnce(failure)
    setPolarProductPrice({ amount: RAISED_CORE_AMOUNT, productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] })
    const logged = vi.spyOn(console, "error").mockReturnValue()

    await expect(worker.scheduled(scheduledEvent(SCHEDULE.REFRESH.CRON))).rejects.toStrictEqual(
      new AggregateError([failure], "1 of 2 scheduled tasks failed"),
    )

    const snapshot = await readPriceSnapshot()

    expect(snapshot?.products).toContainEqual(
      expect.objectContaining({ amount: RAISED_CORE_AMOUNT, id: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] }),
    )
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ cron: SCHEDULE.REFRESH.CRON }), failure)
  })
})
