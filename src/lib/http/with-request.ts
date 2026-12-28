import { createMiddleware } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import * as zod from "zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const TRANSLATION_KEY_CODES: ReadonlySet<ErrorCodes["code"]> = new Set([ERROR_CODES.AUTH_API_ERROR])

const publicMessage = ({ code, message }: AppError): string => (TRANSLATION_KEY_CODES.has(code) ? message : code)

const publicError = (error: Error): AppError => {
  if (error instanceof AppError) {
    return new AppError(error.code, publicMessage(error))
  }

  if (error instanceof zod.ZodError) {
    return new AppError(ERROR_CODES.VALIDATION)
  }

  logger.error({ error, event: LOG_EVENT.SERVER_FUNCTION.REQUEST })

  return new AppError(ERROR_CODES.INTERNAL_ERROR)
}

export const withRequest = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const result = await attemptAsync(() => next({ context: { requestHeaders: getRequest().headers } }))

  if (result.ok) {
    return result.value
  }

  throw publicError(result.error)
})
