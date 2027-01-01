import { isNotFound, isRedirect, notFound, redirect } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { DrizzleQueryError } from "drizzle-orm/errors"
import { inspect } from "node:util"
import { describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { withRequest } from "~/src/lib/http/with-request"

import { ROUTES } from "~/src/routes"

const EMAIL = "buyer@example.test"

const THROWN = [
  { is: isRedirect, kind: "a redirect", refuse: () => redirect({ throw: true, to: ROUTES.HOME }) },
  { is: isNotFound, kind: "a not found", refuse: () => notFound({ throw: true }) },
]

describe("the request middleware", () => {
  it.each(THROWN)("passes $kind that a handler throws to the caller unchanged and logs nothing", async ({ is, refuse }) => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        refuse()
      })

    await expect(action()).rejects.toSatisfy(is)
    expect(logged).not.toHaveBeenCalled()
  })

  it("logs a failed query without the values it was sent with, and tells the caller neither", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new DrizzleQueryError("select * from user where email = ?", [EMAIL], new Error("D1 is unavailable"))
      })

    await expect(action()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)

    expect(logged).toHaveBeenCalledOnce()
    expect(inspect(logged.mock.calls)).toContain("select * from user where email = ?")
    expect(inspect(logged.mock.calls)).not.toContain(EMAIL)
  })
})
