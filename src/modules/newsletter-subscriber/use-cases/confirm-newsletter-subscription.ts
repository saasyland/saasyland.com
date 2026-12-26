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

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import {
  NEWSLETTER_EMAIL_PURPOSE,
  NEWSLETTER_STATUS,
  NEWSLETTER_SUBSCRIBER_MUTATION_KEYS,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

import type notificationMessages from "~/messages/en-US/emails.newsletter-notification-email.json"
import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"
import { NEWSLETTER_NOTIFICATION_NAMESPACE, NewsletterNotificationEmail } from "~/src/presentation/emails/newsletter-notification-email"

interface ConfirmedSubscription {
  readonly subscriber: Pick<NewsletterSubscriber["select"], "email" | "id" | "locale">
  readonly token: string
}

const sendOwnerNotification = async ({ subscriber, token }: ConfirmedSubscription): Promise<void> => {
  const locale = I18N.DEFAULT_LOCALE
  const messages = await loadNamespace<typeof notificationMessages>({ locale, namespace: NEWSLETTER_NOTIFICATION_NAMESPACE })

  await sendEmail({
    from: NOTIFICATIONS_EMAIL,
    idempotency: { purpose: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_NOTIFICATION, token },
    react: createElement(NewsletterNotificationEmail, { email: subscriber.email, locale, messages, subscriberLocale: subscriber.locale }),
    subject: createTranslator({ locale, messages })("subject"),
    to: CONTACT_EMAIL,
  })
}

const notifyOwner = async (confirmed: ConfirmedSubscription): Promise<void> => {
  const notified = await attemptAsync(() => sendOwnerNotification(confirmed))
  if (notified.ok) {
    return
  }

  logger.error({
    details: { subscriberId: confirmed.subscriber.id },
    error: notified.error,
    event: LOG_EVENT.NEWSLETTER.OWNER_NOTIFICATION,
  })
}

export const confirmNewsletterSubscription = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.TOKEN, kind: "confirm-newsletter-subscription" })])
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

    if (confirmed) {
      await notifyOwner({ subscriber: confirmed, token })

      return { confirmed: true }
    }

    return { confirmed: false }
  })

export const confirmNewsletterSubscriptionMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["confirmNewsletterSubscription"]) => confirmNewsletterSubscription({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER_MUTATION_KEYS.CONFIRM,
})
