import { SCHEDULE } from "~/src/modules/_core/constants/schedule"
import { TIME } from "~/src/modules/_core/constants/time"

import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "~/src/presentation/branding"

export const STAR_COUNT = {
  CACHE_KEY: `github:${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}:stars`,
  FETCH_TIMEOUT_MS: 3000,
  QUERY_KEYS: { COUNT: ["github", "stars"] },
  REFRESH_AFTER_MS: SCHEDULE.REFRESH.HOURS * TIME.MILLISECONDS_PER_HOUR,
  SLOT: "data-star-count",
  STAMP: "data-star-count-value",
} as const
