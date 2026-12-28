import { describe, expect, it } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

const AUTH_ERROR_KEY = "accountNotLinked"

describe("app error", () => {
  it("carries the code and message", () => {
    const error = new AppError(ERROR_CODES.AUTH_API_ERROR, AUTH_ERROR_KEY)

    expect(error).toBeInstanceOf(AppError)
    expect(error).toBeInstanceOf(Error)
    expect(error.code).toBe(ERROR_CODES.AUTH_API_ERROR)
    expect(error.message).toBe(AUTH_ERROR_KEY)
    expect(error.name).toBe("AppError")
  })

  it("defaults the message to the code", () => {
    expect(new AppError(ERROR_CODES.UNAUTHORIZED).message).toBe(ERROR_CODES.UNAUTHORIZED)
    expect(new AppError(ERROR_CODES.FORBIDDEN).message).toBe(ERROR_CODES.FORBIDDEN)
  })

  it("exposes one catalog of error codes", () => {
    expect(Object.values(ERROR_CODES)).toStrictEqual([
      "ACCOUNT_LICENSED",
      "AUTH_API_ERROR",
      "CONFLICT",
      "CUSTOMER_LINKED",
      "FORBIDDEN",
      "INTERNAL_ERROR",
      "LICENSE_ACTIVE",
      "NOT_FOUND",
      "TOO_MANY_REQUESTS",
      "TWO_FACTOR_REQUIRED",
      "UNAUTHORIZED",
      "VALIDATION",
    ])
  })
})
