import { PolarClientError, PolarRateLimitError } from "@polar-sh/sdk"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

const ORDER = { id: "ord_1" }
const JUST_BEFORE = 1

const ask = vi.fn<() => Promise<typeof ORDER>>()
const consoleWarn = vi.spyOn(console, "warn")

beforeEach(() => {
  vi.useFakeTimers()
  consoleWarn.mockReturnValue()
})

describe("askPolarWithinLimit", () => {
  it.each([
    { retryAfter: 7, seconds: 7, when: "as long as Polar asks" },
    { retryAfter: undefined, seconds: 60, when: "a minute when Polar names no time" },
  ])("waits $when, logs it and asks again", async ({ retryAfter, seconds }) => {
    ask.mockRejectedValueOnce(new PolarRateLimitError(HTTP_STATUS.TOO_MANY_REQUESTS, retryAfter)).mockResolvedValueOnce(ORDER)
    const answer = askPolarWithinLimit(ask)

    await vi.advanceTimersByTimeAsync(seconds * MILLISECONDS_PER_SECOND - JUST_BEFORE)

    expect(ask).toHaveBeenCalledOnce()
    expect(consoleWarn).toHaveBeenCalledExactlyOnceWith({ event: LOG_EVENT.POLAR.RATE_LIMITED, seconds })

    await vi.advanceTimersByTimeAsync(JUST_BEFORE)

    await expect(answer).resolves.toBe(ORDER)
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it("throws any other error at once", async () => {
    const error = new PolarClientError(HTTP_STATUS.NOT_FOUND, { detail: "Not found" })
    ask.mockRejectedValueOnce(error)

    await expect(askPolarWithinLimit(ask)).rejects.toBe(error)
    expect(ask).toHaveBeenCalledOnce()
  })
})
