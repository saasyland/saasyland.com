import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { NEWSLETTER_STATUS, NEWSLETTER_SUBSCRIBER_QUERY_KEYS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

export const getNewsletterSubscription = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .handler(async ({ context }) => {
    const address = context.auth.user.email.toLowerCase()

    const [row] = await db
      .select({ status: newsletterSubscriber.status })
      .from(newsletterSubscriber)
      .where(eq(newsletterSubscriber.email, address))
      .limit(1)

    return { isSubscribed: row?.status === NEWSLETTER_STATUS.SUBSCRIBED }
  })

export const getNewsletterSubscriptionQuery = queryOptions({
  queryFn: ({ signal }) => getNewsletterSubscription({ signal }),
  queryKey: NEWSLETTER_SUBSCRIBER_QUERY_KEYS.SUBSCRIPTION,
})
