import { afterEach, expect, it, vi } from "vite-plus/test"

import { readWorker } from "~/src/platform/cloudflare-config"
import { setPolarProductPrice } from "~/src/platform/testing/mocks/polar"

import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { REFRESH_SCHEDULE } from "~/src/modules/_core/constants/schedule"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import worker from "~/src/server"

const starCountRefresh = vi.hoisted(() => vi.fn<() => Promise<void>>())

vi.mock(import("~/src/integrations/github/github.stars"), async (importOriginal) => ({
  ...(await importOriginal()),
  refreshStarCount: starCountRefresh,
}))

const RAISED_CORE_AMOUNT = 29_900

const scheduledEvent = (cron: string): ScheduledController => ({ cron, noRetry: vi.fn<() => void>(), scheduledTime: Date.now() })

afterEach(() => {
  vi.restoreAllMocks()
})

it("refreshes the star count on the schedule that cloudflare.config.ts gives it, and on no other", async () => {
  starCountRefresh.mockReset().mockResolvedValue()

  await worker.scheduled(scheduledEvent(REFRESH_SCHEDULE))

  expect(starCountRefresh).toHaveBeenCalledOnce()

  await worker.scheduled(scheduledEvent("*/5 * * * *"))

  expect(starCountRefresh).toHaveBeenCalledOnce()
  expect(readWorker(ENVIRONMENT.PRODUCTION).triggers).toStrictEqual([{ schedule: REFRESH_SCHEDULE, type: "scheduled" }])
})

it("refreshes the Polar price snapshot on the schedule that cloudflare.config.ts gives it, and on no other", async () => {
  const productId = POLAR_PRODUCT_IDS[LICENSE_TIER.CORE]
  const storedAmount = async () => {
    const snapshot = await readPriceSnapshot()

    return snapshot?.products.find(({ id }) => id === productId)?.amount
  }
  const stored = await refreshPriceSnapshot()
  setPolarProductPrice({ amount: RAISED_CORE_AMOUNT, productId })

  await worker.scheduled(scheduledEvent("*/5 * * * *"))

  await expect(storedAmount()).resolves.toBe(stored.products.find(({ id }) => id === productId)?.amount)

  await worker.scheduled(scheduledEvent(REFRESH_SCHEDULE))

  await expect(storedAmount()).resolves.toBe(RAISED_CORE_AMOUNT)
})

it("logs a scheduled task that fails, with its schedule, instead of failing the whole invocation", async () => {
  const failure = new Error("GitHub is unavailable")
  starCountRefresh.mockRejectedValueOnce(failure)
  const logged = vi.spyOn(console, "error").mockReturnValue()

  await expect(worker.scheduled(scheduledEvent(REFRESH_SCHEDULE))).resolves.toBeUndefined()

  expect(logged).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ cron: REFRESH_SCHEDULE }), failure)
})
