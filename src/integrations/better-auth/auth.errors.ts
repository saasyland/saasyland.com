import type * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { HTTP } from "~/src/modules/_core/constants/http"

const AUTH_ERROR_BY_CODE = new Map<string, Auth["errorKey"]>(Object.entries(AUTH.ERRORS))

const errorKeyOf = (code: unknown): Auth["errorKey"] | undefined => AUTH_ERROR_BY_CODE.get(String(code).toUpperCase())

const errorFieldsOf = (value: unknown): zod.infer<typeof authZodSchemas.errorFields> =>
  authZodSchemas.errorFields.safeParse(value).data ?? {}

const statusErrorKey = (statuses: readonly unknown[]): Auth["errorKey"] =>
  statuses.includes(HTTP.STATUS.TOO_MANY_REQUESTS) ? AUTH.ERRORS.TOO_MANY_REQUESTS : AUTH.ERRORS.UNKNOWN_ERROR

export const authErrorKey = (error: unknown): Auth["errorKey"] => {
  const { body, code, status, statusCode } = errorFieldsOf(error)

  return errorKeyOf(code ?? errorFieldsOf(body).code) ?? statusErrorKey([status, statusCode])
}

export const isAuthErrorKey = (key?: string): key is Auth["errorKey"] => Object.values<string | undefined>(AUTH.ERRORS).includes(key)
