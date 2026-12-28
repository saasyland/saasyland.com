import type { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

export interface ErrorCodes {
  code: (typeof ERROR_CODES)[keyof typeof ERROR_CODES]
}
