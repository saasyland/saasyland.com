import { createMiddleware } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { isAPIError } from "better-auth/api"
import * as zod from "zod"

import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"

const handleRequestError = (error: unknown): never => {
  if (error instanceof AppError) {
    throw new AppError(error.code)
  }
  if (isAPIError(error)) {
    throw new AppError(ERROR_CODES.AUTH_API_ERROR, authErrorKey(error))
  }
  if (error instanceof zod.ZodError) {
    throw new AppError(ERROR_CODES.VALIDATION)
  }
  console.error("Server function failed", error)
  throw new AppError(ERROR_CODES.INTERNAL_ERROR)
}

export const withRequest = createMiddleware({ type: "function" }).server(({ next }) =>
  next({ context: { requestHeaders: getRequest().headers } }).catch(handleRequestError),
)
