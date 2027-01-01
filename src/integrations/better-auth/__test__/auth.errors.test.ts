import { APIError } from "better-auth/api"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authError } from "~/src/integrations/better-auth/auth.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"

const NO_PERMISSION_CODES = Object.keys(ERROR_CODES).filter((code) => code.startsWith(AUTH.NO_PERMISSION_PREFIX))

describe(authError, () => {
  it.each([
    { entry: ERROR_CODES.INVALID_PASSWORD, status: HTTP.STATUS.BAD_REQUEST },
    { entry: ERROR_CODES.INVALID_EMAIL_OR_PASSWORD, status: HTTP.STATUS.UNAUTHORIZED },
    { entry: ERROR_CODES.YOU_CANNOT_IMPERSONATE_ADMINS, status: HTTP.STATUS.FORBIDDEN },
    { entry: ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED, status: HTTP.STATUS.TOO_MANY_REQUESTS },
  ])("keeps the code $entry.code, whatever its status", ({ entry, status }) => {
    expect(authError({ code: entry.code, status })).toStrictEqual(new AppError(entry))
  })

  it.each(NO_PERMISSION_CODES)("takes %s for a missing permission", (code) => {
    expect(authError({ code, status: HTTP.STATUS.FORBIDDEN })).toStrictEqual(new AppError(ERROR_CODES.FORBIDDEN))
  })

  it.each([
    { entry: ERROR_CODES.UNAUTHORIZED, status: HTTP.STATUS.UNAUTHORIZED },
    { entry: ERROR_CODES.TOO_MANY_REQUESTS, status: HTTP.STATUS.TOO_MANY_REQUESTS },
    { entry: ERROR_CODES.INTERNAL_ERROR, status: HTTP.STATUS.INTERNAL_SERVER_ERROR },
  ])("goes by status $status when there is no code", ({ entry, status }) => {
    expect(authError({ status })).toStrictEqual(new AppError(entry))
  })
})

describe("the installed Better Auth", () => {
  it("still answers a request over the limit without a code", () => {
    const limiter = readFileSync("node_modules/better-auth/dist/api/rate-limiter/index.mjs", "utf8")

    expect(limiter).toContain('JSON.stringify({ message: "Too many requests. Please try again later." })')
    expect(limiter).toContain("status: 429")
  })

  it("carries the code of a server-side failure on its body", () => {
    const { body, statusCode } = APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.INVALID_PASSWORD)

    expect({ code: body?.code, status: statusCode }).toStrictEqual({
      code: ERROR_CODES.INVALID_PASSWORD.code,
      status: HTTP.STATUS.BAD_REQUEST,
    })
  })
})
