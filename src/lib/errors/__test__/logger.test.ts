import { DrizzleQueryError } from "drizzle-orm/errors"
import { inspect } from "node:util"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { loggableError, logger } from "~/src/lib/errors/logger"

const EMAIL = "buyer@example.test"

const EVENT = LOG_EVENT.ORDER.REFUND

const QUERY = "select * from user where email = ?"

afterEach(() => vi.restoreAllMocks())

describe("loggableError", () => {
  it("keeps the query and the cause of a query that Drizzle could not run, and leaves its values out", () => {
    const cause = new Error("D1 is down")

    expect(loggableError(new DrizzleQueryError(QUERY, [EMAIL], cause))).toStrictEqual({ cause, query: QUERY })
  })

  it("leaves any other failure as it is", () => {
    const failure = new Error("The service is down")

    expect(loggableError(failure)).toBe(failure)
  })
})

describe("logger", () => {
  it.each(["debug", "error", "info", "warn"] as const)("writes an event with its details at the level %s", (level) => {
    const logged = vi.spyOn(console, level).mockReturnValue()

    logger[level]({ details: { orderId: "order-1" }, event: EVENT })

    expect(logged).toHaveBeenCalledExactlyOnceWith({ event: EVENT, orderId: "order-1" })
  })

  it("logs the event with its details, and the error beside them", () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const error = new Error("The service is down")

    logger.error({ details: { orderId: "order-1" }, error, event: EVENT })

    expect(logged).toHaveBeenCalledExactlyOnceWith({ event: EVENT, orderId: "order-1" }, error)
  })

  it("leaves out the values that a failed query was sent with", () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()

    logger.error({
      error: new DrizzleQueryError(QUERY, [EMAIL], new Error("D1 is unavailable")),
      event: EVENT,
    })

    expect(inspect(logged.mock.calls)).toContain("D1 is unavailable")
    expect(inspect(logged.mock.calls)).not.toContain(EMAIL)
  })
})
