import "@tanstack/react-start/server-only"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { emptyResponse } from "~/src/lib/http/http"

export const handleAuthRequest = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const result = await attemptAsync(() => auth.handler(request))

  if (result.ok) {
    return result.value
  }

  logger.error({ error: result.error, event: LOG_EVENT.AUTH.REQUEST })

  return emptyResponse({ status: HTTP_STATUS.INTERNAL_SERVER_ERROR })
}
