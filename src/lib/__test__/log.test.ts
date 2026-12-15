import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { describeError, logError, logWarning } from "~/src/lib/log"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("describeError", () => {
  it("keeps an error's name, message and stack as fields", () => {
    const error = new TypeError("the order has no customer")

    expect(describeError(error)).toStrictEqual({ message: "the order has no customer", name: TypeError.name, stack: error.stack })
  })

  it("writes a thrown value that is not an error as its message", () => {
    expect(describeError("D1 is read-only")).toStrictEqual({ message: "D1 is read-only" })
  })
})

describe("log", () => {
  it("writes an error entry as one object at error level", () => {
    const error = vi.spyOn(console, "error").mockReturnValue()
    const entry = { error: describeError(new Error("Polar answered 503")), message: "the Polar order could not be read", orderId: "ord_1" }

    logError(entry)

    expect(error).toHaveBeenCalledExactlyOnceWith(entry)
  })

  it("writes a warning entry as one object at warning level", () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    const entry = { index: 2, message: "Resend refused an email of a batch", reason: "the address is not valid" }

    logWarning(entry)

    expect(warn).toHaveBeenCalledExactlyOnceWith(entry)
  })
})
