import { PolarClientError } from "@polar-sh/sdk"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

import { attemptExpected } from "~/src/lib/result"

export const isPolarStatus = (error: unknown, ...statuses: readonly number[]): error is PolarClientError =>
  error instanceof PolarClientError && statuses.includes(error.statusCode)

export const askPolar = async <TAnswer>(ask: () => Promise<TAnswer>): Promise<TAnswer> => {
  const answered = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP_STATUS.NOT_FOUND), reason: ERROR_CODES.NOT_FOUND }],
    run: ask,
  })

  if (answered.ok) {
    return answered.value
  }

  throw new AppError(answered.reason)
}
