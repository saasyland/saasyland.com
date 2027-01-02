import { createElement } from "react"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { confirmationExpiry, createToken, newsletterUrl } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"

import { NewsletterConfirmationEmail } from "~/src/presentation/emails/newsletter-confirmation-email"
import { ROUTES } from "~/src/routes"

export const subscribeToNewsletter = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.SUBSCRIBE })])
  .validator((input: NewsletterSubscriber["subscribeToNewsletter"]) => newsletterSubscriberZodSchemas.subscribeToNewsletter.parse(input))
  .handler(async ({ data: { email, locale, source } }) => {
    const confirmationToken = createToken()
    const confirmUrl = newsletterUrl({ locale, pathname: ROUTES.NEWSLETTER.CONFIRM, token: confirmationToken })
    const address = email.toLowerCase()

    const [existing] = await db
      .select({ status: newsletterSubscriber.status })
      .from(newsletterSubscriber)
      .where(eq(newsletterSubscriber.email, address))
      .limit(1)

    if (existing?.status === NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED) {
      return { status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.ALREADY_SUBSCRIBED }
    }

    if (await withinRecipientRateLimit({ kind: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION, recipient: address })) {
      await db
        .insert(newsletterSubscriber)
        .values({
          confirmationExpiresAt: confirmationExpiry(),
          confirmationToken,
          email: address,
          id: v7(),
          locale,
          source: source ?? NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER,
          unsubscribeToken: createToken(),
        })
        .onConflictDoUpdate({
          set: { confirmationExpiresAt: confirmationExpiry(), confirmationToken, locale, status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING },
          target: newsletterSubscriber.email,
        })

      const t = await loadTranslator({
        locale,
        namespace: NAMESPACES.EMAILS.NEWSLETTER_CONFIRMATION_EMAIL,
      })

      await sendEmail({
        idempotency: { purpose: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION, token: confirmationToken },
        locale,
        namespace: NAMESPACES.EMAILS.NEWSLETTER_CONFIRMATION_EMAIL,
        react: createElement(NewsletterConfirmationEmail, { confirmUrl }),
        subject: t("subject"),
        to: address,
      })
    }

    return { status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT }
  })

export const subscribeToNewsletterMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["subscribeToNewsletter"]) => subscribeToNewsletter({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.SUBSCRIBE,
})
