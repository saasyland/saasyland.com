import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, gte, lt } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { previousTimeSeries, timeSeries } from "~/src/modules/_core/utils/time-series"
import { NEWSLETTER_STATUS, NEWSLETTER_SUBSCRIBER_QUERY_KEYS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"

export const getNewSubscribers = createServerFn({ method: "GET" })
  .middleware([authorized({ newsletter: ["read"] })])
  .validator((input: NewsletterSubscriber["getNewSubscribers"]) => newsletterSubscriberZodSchemas.getNewSubscribers.parse(input))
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
      .where(and(eq(newsletterSubscriber.status, NEWSLETTER_STATUS.SUBSCRIBED), gte(newsletterSubscriber.subscribedAt, previousSince)))

    return {
      current: totals.reduce((sum, row) => sum + row.current, 0),
      previous: totals.reduce((sum, row) => sum + row.previous, 0),
    }
  })

export const newSubscribersQuery = (input: NewsletterSubscriber["getNewSubscribers"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getNewSubscribers>>>({
    queryFn: () => getNewSubscribers({ data: input }),
    queryKey: [...NEWSLETTER_SUBSCRIBER_QUERY_KEYS.NEW_SUBSCRIBERS, newsletterSubscriberZodSchemas.getNewSubscribers.parse(input)],
  })
