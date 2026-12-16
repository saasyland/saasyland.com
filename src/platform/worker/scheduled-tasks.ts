import { STAR_COUNT_REFRESH_SCHEDULE } from "~/src/data/repository-stars"

export interface ScheduledTask {
  readonly run: () => Promise<void>
  readonly schedule: string
}

export const SCHEDULED_TASKS: readonly ScheduledTask[] = [
  {
    run: () => import("~/src/integrations/github/github.stars").then(({ refreshStarCount }) => refreshStarCount()),
    schedule: STAR_COUNT_REFRESH_SCHEDULE,
  },
]
