import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { count, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { totalOf } from "~/src/lib/collections/total"

export const getNewsletterSubscribers = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ newsletter: ["read"] })])
  .handler(async () => {
    const totals = await db
      .select({ total: count() })
      .from(newsletterSubscriber)
      .where(eq(newsletterSubscriber.status, NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED))

    return { total: totalOf({ rows: totals, value: (row) => row.total }) }
  })

export const newsletterSubscribersQuery = queryOptions({
  queryFn: () => getNewsletterSubscribers(),
  queryKey: NEWSLETTER_SUBSCRIBER.QUERY_KEYS.SUBSCRIBERS,
})
