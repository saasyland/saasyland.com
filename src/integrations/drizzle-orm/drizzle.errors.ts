import { DrizzleQueryError } from "drizzle-orm/errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

const UNIQUE_VIOLATION = "UNIQUE constraint failed"

export const loggableError = (error: unknown): unknown =>
  error instanceof DrizzleQueryError ? { cause: error.cause, query: error.query } : error

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && (error.message.includes(UNIQUE_VIOLATION) || isUniqueViolation(error.cause))

export const rethrowAsConflict = (error: unknown): never => {
  if (isUniqueViolation(error)) {
    throw new AppError(ERROR_CODES.CONFLICT)
  }

  throw error
}
