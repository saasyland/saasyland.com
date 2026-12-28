import { PolarRateLimitError } from "@polar-sh/sdk"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TIME } from "~/src/modules/_core/constants/time"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

export const askPolarWithinLimit = async <TResponse>(ask: () => Promise<TResponse>): Promise<TResponse> => {
  const answered = await attemptAsync(ask)
  if (answered.ok) {
    return answered.value
  }

  if (answered.error instanceof PolarRateLimitError) {
    const seconds = answered.error.retryAfter ?? POLAR.DEFAULT_PAUSE_SECONDS
    logger.warn({ details: { seconds }, event: LOG_EVENT.POLAR.RATE_LIMITED })
    await wait(seconds * TIME.MILLISECONDS_PER_SECOND)

    return askPolarWithinLimit(ask)
  }

  throw answered.error
}
