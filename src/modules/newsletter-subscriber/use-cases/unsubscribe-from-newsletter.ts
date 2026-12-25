import { mutationOptions } from "@tanstack/react-query"
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { NEWSLETTER_STATUS, NEWSLETTER_SUBSCRIBER_MUTATION_KEYS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"

export const unsubscribeByToken = createServerOnlyFn(async (token: string): Promise<void> => {
  await db
    .update(newsletterSubscriber)
    .set({ status: NEWSLETTER_STATUS.UNSUBSCRIBED, unsubscribedAt: new Date() })
    .where(eq(newsletterSubscriber.unsubscribeToken, token))
})

export const unsubscribeInOneClick = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const link = newsletterSubscriberZodSchemas.unsubscribeFromNewsletter.safeParse({ token: new URL(request.url).searchParams.get("token") })

  if (link.success) {
    await unsubscribeByToken(link.data.token)

    return Response.json({ unsubscribed: true })
  }

  return Response.json({ unsubscribed: false }, { status: HTTP_STATUS.BAD_REQUEST })
}

export const unsubscribeFromNewsletter = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMITS.TOKEN, kind: "unsubscribe-from-newsletter" })])
  .validator((input: NewsletterSubscriber["unsubscribeFromNewsletter"]) =>
    newsletterSubscriberZodSchemas.unsubscribeFromNewsletter.parse(input),
  )
  .handler(async ({ data: { token } }): Promise<{ unsubscribed: true }> => {
    await unsubscribeByToken(token)

    return { unsubscribed: true }
  })

export const unsubscribeFromNewsletterMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["unsubscribeFromNewsletter"]) => unsubscribeFromNewsletter({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER_MUTATION_KEYS.UNSUBSCRIBE,
})
