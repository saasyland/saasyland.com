import type { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

export interface ErrorCodes {
  code: keyof typeof ERROR_CODES
  entry: (typeof ERROR_CODES)[ErrorCodes["code"]]
}
