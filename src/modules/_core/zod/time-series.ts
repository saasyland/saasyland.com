import * as zod from "zod"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

const period = zod.object({ period: zod.enum(TIME_SERIES.PERIODS).default(TIME_SERIES.DEFAULT_PERIOD) })

const timeRange = zod.object({ range: zod.enum(TIME_SERIES.RANGES).default(TIME_SERIES.DEFAULT_RANGE) })

export const timeSeriesZodSchemas = { period, timeRange }
