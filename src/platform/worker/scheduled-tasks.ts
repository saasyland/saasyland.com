import { REFRESH_SCHEDULE } from "~/src/modules/_core/constants/schedule"

export interface ScheduledTask {
  readonly run: () => Promise<unknown>
  readonly schedule: string
}

export const SCHEDULED_TASKS: readonly ScheduledTask[] = [
  {
    run: () => import("~/src/integrations/github/github.stars").then(({ refreshStarCount }) => refreshStarCount()),
    schedule: REFRESH_SCHEDULE,
  },
  {
    run: () => import("~/src/integrations/polar/polar.price-snapshot").then(({ refreshPriceSnapshot }) => refreshPriceSnapshot()),
    schedule: REFRESH_SCHEDULE,
  },
]
