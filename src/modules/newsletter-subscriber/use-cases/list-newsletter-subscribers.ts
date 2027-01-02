import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, asc, count, desc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"

import { totalOf } from "~/src/lib/collections/total"

const sortColumns = {
  createdAt: newsletterSubscriber.createdAt,
  email: newsletterSubscriber.email,
  locale: newsletterSubscriber.locale,
  status: newsletterSubscriber.status,
  subscribedAt: newsletterSubscriber.subscribedAt,
}

const matching = ({
  filters: { createdAt, locale, source, status, subscribedAt },
  search,
}: {
  readonly filters: NewsletterSubscriber["subscriberFilters"]
  readonly search: string | undefined
}): SQL | undefined =>
  and(
    ...anyContains({ columns: [newsletterSubscriber.email], text: search }),
    ...withinDates({ expression: newsletterSubscriber.createdAt, range: createdAt }),
    ...oneOf({ column: newsletterSubscriber.locale, values: locale }),
    ...oneOf({ column: newsletterSubscriber.source, values: source }),
    ...oneOf({ column: newsletterSubscriber.status, values: status }),
    ...withinDates({ expression: newsletterSubscriber.subscribedAt, range: subscribedAt }),
  )

export const listNewsletterSubscribers = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ newsletter: ["read"] })])
  .validator((input: NewsletterSubscriber["listNewsletterSubscribers"]) =>
    newsletterSubscriberZodSchemas.listNewsletterSubscribers.parse(input),
  )
  .handler(async ({ data }) => {
    const where = matching({ filters: data.filters, search: data.search })
    const [rows, totals] = await db.batch([
      db
        .select({
          createdAt: newsletterSubscriber.createdAt,
          email: newsletterSubscriber.email,
          id: newsletterSubscriber.id,
          locale: newsletterSubscriber.locale,
          source: newsletterSubscriber.source,
          status: newsletterSubscriber.status,
          subscribedAt: newsletterSubscriber.subscribedAt,
          unsubscribedAt: newsletterSubscriber.unsubscribedAt,
        })
        .from(newsletterSubscriber)
        .where(where)
        .orderBy(
          ...sortedBy({ columns: sortColumns, sorting: data.sorting }),
          desc(newsletterSubscriber.createdAt),
          asc(newsletterSubscriber.id),
        )
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(newsletterSubscriber).where(where),
    ])

    return { rows, total: totalOf({ rows: totals, value: ({ total }) => total }) }
  })

export const newsletterSubscribersPageQuery = (input: NewsletterSubscriber["listNewsletterSubscribers"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof listNewsletterSubscribers>>>({
    queryFn: ({ signal }) => listNewsletterSubscribers({ data: input, signal }),
    queryKey: [...NEWSLETTER_SUBSCRIBER.QUERY_KEYS.LIST, newsletterSubscriberZodSchemas.listNewsletterSubscribers.parse(input)],
  })
