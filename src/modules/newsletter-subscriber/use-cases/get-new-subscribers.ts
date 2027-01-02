import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, gte, lt } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { totalOf } from "~/src/lib/collections/total"

export const getNewSubscribers = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ newsletter: ["read"] })])
  .validator((input: NewsletterSubscriber["getNewSubscribers"]) => timeSeriesZodSchemas.period.parse(input))
  .handler(async ({ data }) => {
    const now = new Date()
    const { since } = timeSeries({ now, range: data.period })
    const previousSince = previousTimeSeries({ now, range: data.period }).since
    const totals = await db
      .select({
        current: countWhere(gte(newsletterSubscriber.subscribedAt, since)),
        previous: countWhere(lt(newsletterSubscriber.subscribedAt, since)),
      })
      .from(newsletterSubscriber)
      .where(
        and(
          eq(newsletterSubscriber.status, NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED),
          gte(newsletterSubscriber.subscribedAt, previousSince),
        ),
      )

    return {
      current: totalOf({ rows: totals, value: (row) => row.current }),
      previous: totalOf({ rows: totals, value: (row) => row.previous }),
    }
  })

export const newSubscribersQuery = (input: NewsletterSubscriber["getNewSubscribers"] = {}) =>
  queryOptions({
    queryFn: () => getNewSubscribers({ data: input }),
    queryKey: [...NEWSLETTER_SUBSCRIBER.QUERY_KEYS.NEW_SUBSCRIBERS, timeSeriesZodSchemas.period.parse(input)],
  })
