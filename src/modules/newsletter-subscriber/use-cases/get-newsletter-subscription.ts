import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

export const getNewsletterSubscription = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const address = context.auth.user.email.toLowerCase()

    const [row] = await db
      .select({ status: newsletterSubscriber.status })
      .from(newsletterSubscriber)
      .where(eq(newsletterSubscriber.email, address))
      .limit(1)

    return { isSubscribed: row?.status === NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED }
  })

export const newsletterSubscriptionQuery = queryOptions({
  queryFn: () => getNewsletterSubscription(),
  queryKey: NEWSLETTER_SUBSCRIBER.QUERY_KEYS.SUBSCRIPTION,
})
