import { PolarClientError } from "@polar-sh/sdk"
import { describe, expect, it } from "vite-plus/test"

import { isPolarStatus, rethrowPolarError } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

const refused = (status: number): PolarClientError => new PolarClientError(status, { detail: "Refused" })

describe("isPolarStatus", () => {
  it("matches a Polar client error with any of the given statuses", () => {
    expect(isPolarStatus(refused(HTTP_STATUS.NOT_FOUND), HTTP_STATUS.NOT_FOUND)).toBe(true)
    expect(isPolarStatus(refused(HTTP_STATUS.UNPROCESSABLE_CONTENT), HTTP_STATUS.BAD_REQUEST, HTTP_STATUS.UNPROCESSABLE_CONTENT)).toBe(true)
  })

  it("rejects another status and any error that is not Polar's", () => {
    expect(isPolarStatus(refused(HTTP_STATUS.FORBIDDEN), HTTP_STATUS.NOT_FOUND)).toBe(false)
    expect(isPolarStatus(new Error("network"), HTTP_STATUS.NOT_FOUND)).toBe(false)
  })
})

describe("rethrowPolarError", () => {
  it("turns Polar's not found into the application's not found", () => {
    expect(() => rethrowPolarError(refused(HTTP_STATUS.NOT_FOUND))).toThrow(new AppError(ERROR_CODES.NOT_FOUND))
  })

  it("throws every other error unchanged", () => {
    const error = refused(HTTP_STATUS.FORBIDDEN)

    expect(() => rethrowPolarError(error)).toThrow(error)
  })
})
