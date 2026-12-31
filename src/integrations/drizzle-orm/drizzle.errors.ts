import { DRIZZLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

import { attemptExpected } from "~/src/lib/errors/result"

const isUniqueViolation = ({ cause, message }: Error): boolean =>
  message.includes(DRIZZLE.UNIQUE_VIOLATION) || (cause instanceof Error && isUniqueViolation(cause))

export const saveUnique = async <TRow>(save: () => Promise<TRow>): Promise<TRow> => {
  const saved = await attemptExpected({ expected: [{ matches: isUniqueViolation, reason: ERROR_CODES.CONFLICT.code }], run: save })

  if (saved.ok) {
    return saved.value
  }

  throw new AppError(ERROR_CODES[saved.reason])
}
