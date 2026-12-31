import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"

const MESSAGE_BY_CODE = new Map<string, Auth["errorKey"]>(Object.entries(AUTH.ERROR_MESSAGES))

const answerOf = (error: object | string | null) => {
  const { body = {}, code = body.code ?? "", status, statusCode } = authZodSchemas.errorFields.safeParse(error).data ?? {}

  return { code, isLimited: status === HTTP.STATUS.TOO_MANY_REQUESTS || statusCode === HTTP.STATUS.TOO_MANY_REQUESTS }
}

const isErrorCode = (code: string): code is ErrorCodes["code"] => Object.hasOwn(ERROR_CODES, code)

export const authError = (error: object): ErrorCodes["entry"] => {
  const { code, isLimited } = answerOf(error)

  if (isErrorCode(code)) {
    return ERROR_CODES[code]
  }

  return isLimited ? ERROR_CODES.TOO_MANY_REQUESTS : ERROR_CODES.INTERNAL_ERROR
}

export const authErrorKey = (error: object | string | null): Auth["errorKey"] => {
  const { code, isLimited } = answerOf(error)

  return MESSAGE_BY_CODE.get(code) ?? (isLimited ? AUTH.ERROR_MESSAGES.TOO_MANY_REQUESTS : AUTH.ERROR_MESSAGES.INTERNAL_ERROR)
}

export const isAuthErrorKey = (key?: string): key is Auth["errorKey"] =>
  Object.values<string | undefined>(AUTH.ERROR_MESSAGES).includes(key)
