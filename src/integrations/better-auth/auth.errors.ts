import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { HTTP } from "~/src/modules/_core/constants/http"

const AUTH_ERROR_BY_CODE = new Map<string, Auth["errorKey"]>(Object.entries(AUTH.ERRORS))

export const authErrorKey = (error: object | string | null): Auth["errorKey"] => {
  const { body = {}, code = body.code, status, statusCode } = authZodSchemas.errorFields.safeParse(error).data ?? {}
  const isLimited = status === HTTP.STATUS.TOO_MANY_REQUESTS || statusCode === HTTP.STATUS.TOO_MANY_REQUESTS

  return AUTH_ERROR_BY_CODE.get(code ?? "") ?? (isLimited ? AUTH.ERRORS.TOO_MANY_REQUESTS : AUTH.ERRORS.UNKNOWN_ERROR)
}

export const isAuthErrorKey = (key?: string): key is Auth["errorKey"] => Object.values<string | undefined>(AUTH.ERRORS).includes(key)
