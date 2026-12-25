import "@tanstack/react-start/server-only"

import { auth } from "~/src/integrations/better-auth/auth.server"
import { loggableError } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { emptyResponse } from "~/src/lib/media-response"

const answerFailure = (error: unknown): Response => {
  console.error("[Better Auth] A request failed", loggableError(error))

  return emptyResponse({ status: HTTP_STATUS.INTERNAL_SERVER_ERROR })
}

export const handleAuthRequest = ({ request }: { readonly request: Request }): Promise<Response> =>
  auth.handler(request).catch(answerFailure)
