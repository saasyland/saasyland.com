import { PolarClientError } from "@polar-sh/sdk"
import { describe, expect, it } from "vite-plus/test"

import { askPolar, isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"

const refused = (status: number): PolarClientError => new PolarClientError(status, { detail: "Refused" })

describe(isPolarStatus, () => {
  it("matches a Polar client error with any of the given statuses", () => {
    expect(isPolarStatus(refused(HTTP.STATUS.NOT_FOUND), HTTP.STATUS.NOT_FOUND)).toBe(true)
    expect(isPolarStatus(refused(HTTP.STATUS.UNPROCESSABLE_CONTENT), HTTP.STATUS.BAD_REQUEST, HTTP.STATUS.UNPROCESSABLE_CONTENT)).toBe(true)
  })

  it("rejects another status and any error that is not Polar's", () => {
    expect(isPolarStatus(refused(HTTP.STATUS.FORBIDDEN), HTTP.STATUS.NOT_FOUND)).toBe(false)
    expect(isPolarStatus(new Error("network"), HTTP.STATUS.NOT_FOUND)).toBe(false)
  })
})

describe(askPolar, () => {
  it("returns Polar's answer", async () => {
    await expect(askPolar(() => Promise.resolve({ id: "ord_1" }))).resolves.toStrictEqual({ id: "ord_1" })
  })

  it("turns Polar's not found into the application's not found", async () => {
    await expect(askPolar(() => Promise.reject(refused(HTTP.STATUS.NOT_FOUND)))).rejects.toThrow(new AppError(ERROR_CODES.NOT_FOUND))
  })

  it("throws every other error unchanged", async () => {
    const error = refused(HTTP.STATUS.FORBIDDEN)

    await expect(askPolar(() => Promise.reject(error))).rejects.toBe(error)
  })
})
