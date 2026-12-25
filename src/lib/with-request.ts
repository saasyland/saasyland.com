import { isNotFound, isRedirect } from "@tanstack/react-router"
import { createMiddleware } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import * as zod from "zod"

import { loggableError } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { ERROR_CODES, type ErrorCode } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"

const TRANSLATION_KEY_CODES: ReadonlySet<ErrorCode> = new Set([ERROR_CODES.AUTH_API_ERROR])

const publicMessage = ({ code, message }: AppError): string => (TRANSLATION_KEY_CODES.has(code) ? message : code)

const isRouterControlFlow = (error: unknown): boolean => isRedirect(error) || isNotFound(error)

const handleRequestError = (error: unknown): never => {
  if (isRouterControlFlow(error)) {
    throw error
  }

  if (error instanceof AppError) {
    throw new AppError(error.code, publicMessage(error))
  }

  if (error instanceof zod.ZodError) {
    throw new AppError(ERROR_CODES.VALIDATION)
  }

  console.error("Server function failed", loggableError(error))
  throw new AppError(ERROR_CODES.INTERNAL_ERROR)
}

export const withRequest = createMiddleware({ type: "function" }).server(({ next }) =>
  next({ context: { requestHeaders: getRequest().headers } }).catch(handleRequestError),
)
