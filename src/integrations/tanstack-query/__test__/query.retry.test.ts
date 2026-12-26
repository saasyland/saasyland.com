import { QueryClient } from "@tanstack/react-query"
import { notFound, redirect } from "@tanstack/react-router"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { QUERY_MAX_RETRIES } from "~/src/integrations/tanstack-query/query.constants"
import { retryTransientFailures } from "~/src/integrations/tanstack-query/query.retry"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

import { ROUTES } from "~/src/routes"

describe("query retries", () => {
  it.each([ERROR_CODES.FORBIDDEN, ERROR_CODES.NOT_FOUND, ERROR_CODES.UNAUTHORIZED, ERROR_CODES.VALIDATION, ERROR_CODES.TOO_MANY_REQUESTS])(
    "never retries a query the server answered with %s, which the same request would get again",
    (code) => {
      expect(retryTransientFailures(0, new AppError(code))).toBe(false)
    },
  )

  it("never retries a redirect or a not found that a server function threw, so the router follows it at once", () => {
    expect(retryTransientFailures(0, redirect({ to: ROUTES.AUTH.SIGN_IN }))).toBe(false)
    expect(retryTransientFailures(0, notFound())).toBe(false)
  })

  it("never retries a sign-in error Better Auth answered", () => {
    expect(retryTransientFailures(0, new AppError(ERROR_CODES.AUTH_API_ERROR, AUTH_ERRORS.ACCOUNT_TEMPORARILY_LOCKED))).toBe(false)
  })

  it("retries an internal error and a failed request until the attempts run out", () => {
    expect(retryTransientFailures(0, new AppError(ERROR_CODES.INTERNAL_ERROR))).toBe(true)
    expect(retryTransientFailures(QUERY_MAX_RETRIES - 1, new TypeError("Failed to fetch"))).toBe(true)
    expect(retryTransientFailures(QUERY_MAX_RETRIES, new TypeError("Failed to fetch"))).toBe(false)
  })

  it("asks once for a query the server refused, and again after an internal error until the attempts run out", async () => {
    const queryClient = new QueryClient()
    const retries = { retry: retryTransientFailures, retryDelay: 0 }
    const refused = vi.fn<() => Promise<never>>().mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    const failing = vi.fn<() => Promise<never>>().mockRejectedValue(new AppError(ERROR_CODES.INTERNAL_ERROR))

    await expect(queryClient.query({ ...retries, queryFn: refused, queryKey: ["refused"] })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(queryClient.query({ ...retries, queryFn: failing, queryKey: ["failing"] })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)

    expect(refused).toHaveBeenCalledOnce()
    expect(failing).toHaveBeenCalledTimes(QUERY_MAX_RETRIES + 1)
  })
})
