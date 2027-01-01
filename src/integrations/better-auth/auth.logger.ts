import "@tanstack/react-start/server-only"

import type { BetterAuthOptions } from "better-auth"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"

import { logger } from "~/src/lib/errors/logger"
import { toError } from "~/src/lib/errors/result"

export const authLogger: BetterAuthOptions["logger"] = {
  log: (level, message, error) => {
    logger[level]({
      details: { message: message.split(AUTH.FAILED_QUERY_VALUES, 1).join("") },
      ...(Boolean(error) && { error: toError(error) }),
      event: LOG_EVENT.AUTH.LIBRARY,
    })
  },
}
