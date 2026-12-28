import { PolarClientError, PolarRateLimitError } from "@polar-sh/sdk"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TIME } from "~/src/modules/_core/constants/time"

const ORDER = { id: "ord_1" }
const JUST_BEFORE = 1

const ask = vi.fn<() => Promise<typeof ORDER>>()

beforeEach(() => {
  vi.useFakeTimers()
})

describe(askPolarWithinLimit, () => {
  it.each([
    { retryAfter: 7, seconds: 7, when: "as long as Polar asks" },
    { retryAfter: undefined, seconds: 60, when: "a minute when Polar names no time" },
  ])("waits $when, logs it and asks again", async ({ retryAfter, seconds }) => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    ask.mockRejectedValueOnce(new PolarRateLimitError(HTTP.STATUS.TOO_MANY_REQUESTS, retryAfter)).mockResolvedValueOnce(ORDER)
    const answer = askPolarWithinLimit(ask)

    await vi.advanceTimersByTimeAsync(seconds * TIME.MILLISECONDS_PER_SECOND - JUST_BEFORE)

    expect(ask).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledExactlyOnceWith({ event: LOG_EVENT.POLAR.RATE_LIMITED, seconds })

    await vi.advanceTimersByTimeAsync(JUST_BEFORE)

    await expect(answer).resolves.toBe(ORDER)
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it("throws any other error at once", async () => {
    const error = new PolarClientError(HTTP.STATUS.NOT_FOUND, { detail: "Not found" })
    ask.mockRejectedValueOnce(error)

    await expect(askPolarWithinLimit(ask)).rejects.toBe(error)
    expect(ask).toHaveBeenCalledOnce()
  })
})
