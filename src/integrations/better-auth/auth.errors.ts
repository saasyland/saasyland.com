import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"

export const authError = ({ code, status }: Auth["failure"]): AppError => {
  if (code?.startsWith(AUTH.NO_PERMISSION_PREFIX)) {
    return new AppError(ERROR_CODES.FORBIDDEN)
  }

  if (code) {
    return new AppError({ code })
  }

  if (status === HTTP.STATUS.UNAUTHORIZED) {
    return new AppError(ERROR_CODES.UNAUTHORIZED)
  }

  if (status === HTTP.STATUS.TOO_MANY_REQUESTS) {
    return new AppError(ERROR_CODES.TOO_MANY_REQUESTS)
  }

  return new AppError(ERROR_CODES.INTERNAL_ERROR)
}
