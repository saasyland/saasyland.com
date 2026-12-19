import { STAR_COUNT_REFRESH_SCHEDULE } from "~/src/data/repository-stars"

export interface ScheduledTask {
  readonly run: () => Promise<unknown>
  readonly schedule: string
}

export const SCHEDULED_TASKS: readonly ScheduledTask[] = [
  {
    run: () => import("~/src/integrations/github/github.stars").then(({ refreshStarCount }) => refreshStarCount()),
    schedule: STAR_COUNT_REFRESH_SCHEDULE,
  },
  {
    run: () => import("~/src/integrations/polar/polar.price-snapshot").then(({ refreshPriceSnapshot }) => refreshPriceSnapshot()),
    schedule: STAR_COUNT_REFRESH_SCHEDULE,
  },
]
