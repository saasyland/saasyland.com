import { PolarClientError } from "@polar-sh/sdk"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"

import { attemptExpected } from "~/src/lib/errors/result"

export const isPolarStatus = (error: Error, ...statuses: readonly number[]): error is PolarClientError =>
  error instanceof PolarClientError && statuses.includes(error.statusCode)

export const askPolar = async <TResponse>(ask: () => Promise<TResponse>): Promise<TResponse> => {
  const answered = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP.STATUS.NOT_FOUND), reason: ERROR_CODES.NOT_FOUND.code }],
    run: ask,
  })

  if (answered.ok) {
    return answered.value
  }

  throw new AppError(ERROR_CODES[answered.reason])
}
