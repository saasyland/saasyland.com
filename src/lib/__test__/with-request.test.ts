import { isNotFound, isRedirect, notFound, redirect } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { DrizzleQueryError } from "drizzle-orm/errors"
import { inspect } from "node:util"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { withRequest } from "~/src/lib/with-request"

import { ROUTES } from "~/src/routes"

const EMAIL = "buyer@example.test"

const THROWN = [
  { is: isRedirect, kind: "a redirect", thrown: (): unknown => redirect({ to: ROUTES.HOME }) },
  { is: isNotFound, kind: "a not found", thrown: (): unknown => notFound() },
]

afterEach(() => vi.restoreAllMocks())

describe("withRequest", () => {
  it.each(THROWN)("passes $kind that a handler throws to the caller unchanged and logs nothing", async ({ is, thrown }) => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw thrown()
      })

    const outcome: unknown = await action().catch((error: unknown) => error)

    expect(is(outcome)).toBe(true)
    expect(logged).not.toHaveBeenCalled()
  })

  it("logs a failed query without the values it was sent with, and tells the caller neither", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new DrizzleQueryError("select * from user where email = ?", [EMAIL], new Error("D1 is unavailable"))
      })

    await expect(action()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)

    expect(logged).toHaveBeenCalledOnce()
    expect(inspect(logged.mock.calls)).toContain("select * from user where email = ?")
    expect(inspect(logged.mock.calls)).not.toContain(EMAIL)
  })
})
