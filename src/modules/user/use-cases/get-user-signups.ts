import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { count, gte } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { bucketOf } from "~/src/integrations/drizzle-orm/drizzle.time-series"

import { type TimePoint, pointsOf, previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { totalOf } from "~/src/modules/_core/utils/total"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

const signupsIn = (points: readonly TimePoint[]): number => totalOf({ rows: points, value: ({ value }) => value })

export const getUserSignups = createServerFn({ method: "GET" })
  .middleware([authorized({ user: ["list"] })])
  .validator((input: User["getUserSignups"]) => userZodSchemas.getUserSignups.parse(input))
  .handler(async ({ data }) => {
    const now = new Date()
    const series = timeSeries({ now, range: data.period })
    const previousSeries = previousTimeSeries({ now, range: data.period })
    const bucket = bucketOf({ bucket: series.bucket, column: user.createdAt })
    const rows = await db.select({ bucket, signups: count() }).from(user).where(gte(user.createdAt, previousSeries.since)).groupBy(bucket)
    const signups = new Map(rows.map((row) => [row.bucket, row.signups]))
    const points = pointsOf({ series, values: signups })
    const previousPoints = pointsOf({ series: previousSeries, values: signups })

    return {
      bucket: series.bucket,
      points,
      previous: { points: previousPoints, total: signupsIn(previousPoints) },
      total: signupsIn(points),
    }
  })

export const userSignupsQuery = (input: User["getUserSignups"] = {}) =>
  queryOptions({
    queryFn: () => getUserSignups({ data: input }),
    queryKey: [...USER_QUERY_KEYS.SIGNUPS, userZodSchemas.getUserSignups.parse(input)],
  })
