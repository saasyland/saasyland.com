import "@tanstack/react-start/server-only"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { emptyResponse } from "~/src/lib/http"
import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

export const handleAuthRequest = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const answered = await attemptAsync(() => auth.handler(request))

  if (answered.ok) {
    return answered.value
  }

  logger.error({ error: answered.error, event: LOG_EVENT.AUTH.REQUEST })

  return emptyResponse({ status: HTTP_STATUS.INTERNAL_SERVER_ERROR })
}
