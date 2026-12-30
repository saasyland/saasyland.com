import { refreshStarCount } from "~/src/integrations/github/github.stars"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { SCHEDULE } from "~/src/modules/_core/constants/schedule"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const SCHEDULED_TASKS: readonly {
  readonly run: () => Promise<void>
  readonly schedule: string
}[] = [
  { run: refreshStarCount, schedule: SCHEDULE.REFRESH.CRON },
  {
    run: async () => {
      await refreshPriceSnapshot()
    },

    schedule: SCHEDULE.REFRESH.CRON,
  },
]

export const runScheduledTasks = async (cron: string): Promise<void> => {
  const tasks = SCHEDULED_TASKS.filter(({ schedule }) => schedule === cron)
  const results = await Promise.all(tasks.map(({ run }) => attemptAsync(run)))

  if (results.every(({ ok }) => ok)) {
    return
  }

  const errors = results.flatMap((result) => (result.ok ? [] : result.error))
  for (const error of errors) {
    logger.error({ details: { cron }, error, event: LOG_EVENT.WORKER.SCHEDULED_TASK })
  }

  throw new AggregateError(errors, `${errors.length} of ${tasks.length} scheduled tasks failed`)
}
