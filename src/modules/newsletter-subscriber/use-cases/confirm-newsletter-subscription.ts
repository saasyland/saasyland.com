import { createElement } from "react"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, gt, sql } from "drizzle-orm"
import { createTranslator } from "use-intl"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import {
  NEWSLETTER_EMAIL_PURPOSE,
  NEWSLETTER_STATUS,
  NEWSLETTER_SUBSCRIBER_MUTATION_KEYS,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

import { describeError, logError } from "~/src/lib/log"

import type notificationMessages from "~/messages/en-US/emails.newsletter-notification-email.json"
import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"
import { NEWSLETTER_NOTIFICATION_NAMESPACE, NewsletterNotificationEmail } from "~/src/presentation/emails/newsletter-notification-email"

export const confirmNewsletterSubscription = createServerFn({ method: "POST" })
  .middleware([withRateLimit("confirm-newsletter-subscription", RATE_LIMITS.TOKEN)])
  .validator((input: NewsletterSubscriber["confirmNewsletterSubscription"]) =>
    newsletterSubscriberZodSchemas.confirmNewsletterSubscription.parse(input),
  )
  .handler(async ({ data: { token } }) => {
    const now = new Date()

    const [confirmed] = await db
      .update(newsletterSubscriber)
      .set({
        confirmationExpiresAt: sql`null`,
        confirmationToken: sql`null`,
        status: NEWSLETTER_STATUS.SUBSCRIBED,
        subscribedAt: now,
        unsubscribedAt: sql`null`,
      })
      .where(and(eq(newsletterSubscriber.confirmationToken, token), gt(newsletterSubscriber.confirmationExpiresAt, now)))
      .returning({ email: newsletterSubscriber.email, id: newsletterSubscriber.id, locale: newsletterSubscriber.locale })

    if (!confirmed) {
      return { confirmed: false }
    }

    try {
      const locale = I18N.DEFAULT_LOCALE
      const messages = await loadNamespace<typeof notificationMessages>({ locale, namespace: NEWSLETTER_NOTIFICATION_NAMESPACE })

      await sendEmail({
        from: NOTIFICATIONS_EMAIL,
        idempotency: { purpose: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_NOTIFICATION, token },
        react: createElement(NewsletterNotificationEmail, {
          email: confirmed.email,
          locale,
          messages,
          subscriberLocale: confirmed.locale,
        }),
        subject: createTranslator({ locale, messages })("subject"),
        to: CONTACT_EMAIL,
      })
    } catch (error) {
      logError({
        error: describeError(error),
        message: "the owner notification of a newsletter subscription was not sent",
        subscriberId: confirmed.id,
      })
    }

    return { confirmed: true }
  })

export const confirmNewsletterSubscriptionMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["confirmNewsletterSubscription"]) => confirmNewsletterSubscription({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER_MUTATION_KEYS.CONFIRM,
})
