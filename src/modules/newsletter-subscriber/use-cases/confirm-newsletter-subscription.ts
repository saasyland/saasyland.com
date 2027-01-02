import { createElement } from "react"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, gt, sql } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"
import { NewsletterNotificationEmail } from "~/src/presentation/emails/newsletter-notification-email"

const sendOwnerNotification = async ({
  subscriber,
  token,
}: {
  readonly subscriber: Pick<NewsletterSubscriber["select"], "email" | "locale">
  readonly token: string
}): Promise<void> => {
  const locale = I18N.DEFAULT_LOCALE
  const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.NEWSLETTER_NOTIFICATION_EMAIL })

  await sendEmail({
    from: NOTIFICATIONS_EMAIL,
    idempotency: { purpose: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_NOTIFICATION, token },
    locale,
    namespace: NAMESPACES.EMAILS.NEWSLETTER_NOTIFICATION_EMAIL,
    react: createElement(NewsletterNotificationEmail, { subscriber }),
    subject: t("subject"),
    to: CONTACT_EMAIL,
  })
}

export const confirmNewsletterSubscription = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.CONFIRM })])
  .validator((input: NewsletterSubscriber["tokenInput"]) => newsletterSubscriberZodSchemas.tokenInput.parse(input))
  .handler(async ({ data: { token } }) => {
    const now = new Date()

    const [confirmed] = await db
      .update(newsletterSubscriber)
      .set({
        confirmationExpiresAt: sql`null`,
        confirmationToken: sql`null`,
        status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
        subscribedAt: now,
        unsubscribedAt: sql`null`,
      })
      .where(and(eq(newsletterSubscriber.confirmationToken, token), gt(newsletterSubscriber.confirmationExpiresAt, now)))
      .returning({ email: newsletterSubscriber.email, id: newsletterSubscriber.id, locale: newsletterSubscriber.locale })

    if (confirmed) {
      const notified = await attemptAsync(() => sendOwnerNotification({ subscriber: confirmed, token }))
      if (!notified.ok) {
        logger.error({ details: { subscriberId: confirmed.id }, error: notified.error, event: LOG_EVENT.NEWSLETTER.OWNER_NOTIFICATION })
      }

      return { confirmed: true }
    }

    return { confirmed: false }
  })

export const confirmNewsletterSubscriptionMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["tokenInput"]) => confirmNewsletterSubscription({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.CONFIRM,
})
