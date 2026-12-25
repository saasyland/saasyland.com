import { PolarRateLimitError } from "@polar-sh/sdk"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { wait } from "~/src/lib/duration"
import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

const DEFAULT_PAUSE_SECONDS = 60

export const askPolarWithinLimit = async <TAnswer>(ask: () => Promise<TAnswer>): Promise<TAnswer> => {
  const answered = await attemptAsync(ask)
  if (answered.ok) {
    return answered.value
  }

  if (answered.error instanceof PolarRateLimitError) {
    const seconds = answered.error.retryAfter ?? DEFAULT_PAUSE_SECONDS
    logger.warn({ details: { seconds }, event: LOG_EVENT.POLAR.RATE_LIMITED })
    await wait(seconds * MILLISECONDS_PER_SECOND)

    return askPolarWithinLimit(ask)
  }

  throw answered.error
}
