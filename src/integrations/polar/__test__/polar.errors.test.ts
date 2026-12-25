import { PolarClientError } from "@polar-sh/sdk"
import { describe, expect, it } from "vite-plus/test"

import { askPolar, isPolarStatus } from "~/src/integrations/polar/polar.errors"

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

describe("askPolar", () => {
  it("returns Polar's answer", async () => {
    await expect(askPolar(() => Promise.resolve({ id: "ord_1" }))).resolves.toStrictEqual({ id: "ord_1" })
  })

  it("turns Polar's not found into the application's not found", async () => {
    await expect(askPolar(() => Promise.reject(refused(HTTP_STATUS.NOT_FOUND)))).rejects.toThrow(new AppError(ERROR_CODES.NOT_FOUND))
  })

  it("throws every other error unchanged", async () => {
    const error = refused(HTTP_STATUS.FORBIDDEN)

    await expect(askPolar(() => Promise.reject(error))).rejects.toBe(error)
  })
})
