import { PolarClientError } from "@polar-sh/sdk"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

export const isPolarStatus = (error: unknown, ...statuses: readonly number[]): error is PolarClientError =>
  error instanceof PolarClientError && statuses.includes(error.statusCode)

export const rethrowPolarError = (error: unknown): never => {
  if (isPolarStatus(error, HTTP_STATUS.NOT_FOUND)) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}
