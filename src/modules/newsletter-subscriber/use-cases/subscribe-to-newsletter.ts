import { createElement } from "react"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { createTranslator } from "use-intl"
import { v7 } from "uuid"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import {
  NEWSLETTER_EMAIL_PURPOSE,
  NEWSLETTER_SOURCE,
  NEWSLETTER_STATUS,
  NEWSLETTER_SUBSCRIBER_MUTATION_KEYS,
  SUBSCRIPTION_RESULT,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { confirmationExpiry, confirmationUrl, createToken } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMITS, RECIPIENT_LIMIT_REACHED } from "~/src/modules/rate-limit/rate-limit.constants"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { logWarning } from "~/src/lib/log"
import { trustedRequestOrigin } from "~/src/lib/request-origin"

import type confirmationMessages from "~/messages/en-US/emails.newsletter-confirmation-email.json"
import { NEWSLETTER_CONFIRMATION_NAMESPACE, NewsletterConfirmationEmail } from "~/src/presentation/emails/newsletter-confirmation-email"

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .middleware([withRateLimit("subscribe-to-newsletter", RATE_LIMITS.SENSITIVE)])
  .validator((input: NewsletterSubscriber["subscribeToNewsletter"]) => newsletterSubscriberZodSchemas.subscribeToNewsletter.parse(input))
  .handler(async ({ data: { email, locale, source } }) => {
    const origin = trustedRequestOrigin(getRequest())
    const address = email.toLowerCase()

    const [existing] = await db
      .select({ status: newsletterSubscriber.status })
      .from(newsletterSubscriber)
      .where(eq(newsletterSubscriber.email, address))
      .limit(1)

    if (existing?.status === NEWSLETTER_STATUS.SUBSCRIBED) {
      return { status: SUBSCRIPTION_RESULT.ALREADY_SUBSCRIBED }
    }

    if (!(await withinRecipientRateLimit({ kind: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION, recipient: address }))) {
      logWarning({ message: RECIPIENT_LIMIT_REACHED, purpose: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION })
      return { status: SUBSCRIPTION_RESULT.CONFIRMATION_SENT }
    }

    const confirmationToken = createToken()

    await db
      .insert(newsletterSubscriber)
      .values({
        confirmationExpiresAt: confirmationExpiry(),
        confirmationToken,
        email: address,
        id: v7(),
        locale,
        source: source ?? NEWSLETTER_SOURCE.FOOTER,
        unsubscribeToken: createToken(),
      })
      .onConflictDoUpdate({
        set: { confirmationExpiresAt: confirmationExpiry(), confirmationToken, locale, status: NEWSLETTER_STATUS.PENDING },
        target: newsletterSubscriber.email,
      })

    const messages = await loadNamespace<typeof confirmationMessages>({ locale, namespace: NEWSLETTER_CONFIRMATION_NAMESPACE })

    await sendEmail({
      idempotency: { purpose: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION, token: confirmationToken },
      react: createElement(NewsletterConfirmationEmail, {
        confirmUrl: confirmationUrl({ locale, origin, token: confirmationToken }),
        locale,
        messages,
      }),
      subject: createTranslator({ locale, messages })("subject"),
      to: address,
    })

    return { status: SUBSCRIPTION_RESULT.CONFIRMATION_SENT }
  })

export const subscribeToNewsletterMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["subscribeToNewsletter"]) => subscribeToNewsletter({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER_MUTATION_KEYS.SUBSCRIBE,
})
