import { mutationOptions } from "@tanstack/react-query"
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

export const unsubscribeByToken = createServerOnlyFn(async (token: string): Promise<void> => {
  await db
    .update(newsletterSubscriber)
    .set({ status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, unsubscribedAt: new Date() })
    .where(eq(newsletterSubscriber.unsubscribeToken, token))
})

export const unsubscribeInOneClick = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const link = newsletterSubscriberZodSchemas.tokenInput.safeParse({ token: new URL(request.url).searchParams.get("token") })

  if (link.success) {
    await unsubscribeByToken(link.data.token)

    return Response.json({ unsubscribed: true })
  }

  return Response.json({ unsubscribed: false }, { status: HTTP.STATUS.BAD_REQUEST })
}

export const unsubscribeFromNewsletter = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.UNSUBSCRIBE })])
  .validator((input: NewsletterSubscriber["tokenInput"]) => newsletterSubscriberZodSchemas.tokenInput.parse(input))
  .handler(async ({ data: { token } }): Promise<{ unsubscribed: true }> => {
    await unsubscribeByToken(token)

    return { unsubscribed: true }
  })

export const unsubscribeFromNewsletterMutation = mutationOptions({
  mutationFn: (data: NewsletterSubscriber["tokenInput"]) => unsubscribeFromNewsletter({ data }),
  mutationKey: NEWSLETTER_SUBSCRIBER.MUTATION_KEYS.UNSUBSCRIBE,
})
