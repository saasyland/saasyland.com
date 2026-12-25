import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq, sql } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import {
  NEWSLETTER_SOURCE,
  NEWSLETTER_STATUS,
  NEWSLETTER_SUBSCRIBER_MUTATION_KEYS,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { createToken } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import type { User } from "~/src/modules/user/user.types"

interface SubscribedUser {
  readonly locale: SupportedLocale
  readonly user: Pick<User["select"], "email" | "emailVerified">
}

const subscribe = async ({ locale, user }: SubscribedUser) => {
  if (user.emailVerified) {
    await db
      .insert(newsletterSubscriber)
      .values({
        email: user.email.toLowerCase(),
        id: v7(),
        locale,
        source: NEWSLETTER_SOURCE.APP,
        status: NEWSLETTER_STATUS.SUBSCRIBED,
        subscribedAt: new Date(),
        unsubscribeToken: createToken(),
      })
      .onConflictDoUpdate({
        set: {
          confirmationExpiresAt: sql`null`,
          confirmationToken: sql`null`,
          locale,
          status: NEWSLETTER_STATUS.SUBSCRIBED,
          subscribedAt: new Date(),
          unsubscribedAt: sql`null`,
        },
        target: newsletterSubscriber.email,
      })

    return { isSubscribed: true }
  }

  throw new AppError(ERROR_CODES.FORBIDDEN)
}

const unsubscribe = async (email: string) => {
  await db
    .update(newsletterSubscriber)
    .set({ status: NEWSLETTER_STATUS.UNSUBSCRIBED, unsubscribedAt: new Date() })
    .where(eq(newsletterSubscriber.email, email.toLowerCase()))

  return { isSubscribed: false }
}

export const setNewsletterSubscription = createServerFn({ method: "POST" })
  .middleware([authorized()])
  .validator((input: NewsletterSubscriber["setNewsletterSubscription"]) =>
    newsletterSubscriberZodSchemas.setNewsletterSubscription.parse(input),
  )
  .handler(({ context: { auth }, data: { isSubscribed, locale } }) =>
    isSubscribed ? subscribe({ locale, user: auth.user }) : unsubscribe(auth.user.email),
  )

export const setNewsletterSubscriptionMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["setNewsletterSubscription"]) => setNewsletterSubscription({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER_MUTATION_KEYS.SET_SUBSCRIPTION,
})
