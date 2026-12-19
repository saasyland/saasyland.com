import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import {
  NEWSLETTER_SOURCE,
  NEWSLETTER_STATUS,
  NEWSLETTER_TOKEN_LENGTH,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { type DemoSeed, daysBefore, demoId, demoPerson } from "~/e2e/data/demo"

const DEMO_SUBSCRIBERS = [
  { daysAgo: 52, locale: "en-US", name: "Maya Chen", source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 46, locale: "de-DE", name: "Jonas Weber", source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 41, locale: "it-IT", name: "Sofia Rossi", source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 35, locale: "pl-PL", name: "Zofia Nowak", source: NEWSLETTER_SOURCE.APP },
  { daysAgo: 25, locale: "uk-UA", name: "Olena Kovalenko", source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 20, locale: "pt-BR", name: "Tomás Silva", source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 18, locale: "ja-JP", name: "Yuki Tanaka", source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 13, locale: "de-DE", name: "Lena Fischer", source: NEWSLETTER_SOURCE.APP },
  { daysAgo: 9, locale: "fr-FR", name: "Chloé Bernard", source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 6, locale: "pl-PL", name: "Julia Kowalska", source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 3, locale: "en-US", name: "Daniel Kim", source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 0, locale: "es-ES", name: "Mateo García", source: NEWSLETTER_SOURCE.BLOG },
] as const satisfies readonly { daysAgo: number; locale: SupportedLocale; name: string; source: string }[]

const token = (email: string): string =>
  [demoId(email), demoId(`${email}:token`)].join("").replaceAll("-", "").slice(0, NEWSLETTER_TOKEN_LENGTH)

export const seedDemoSubscribers: DemoSeed = async (now) => {
  const { db } = await import("~/src/integrations/drizzle-orm/drizzle.database")

  await Promise.all(
    DEMO_SUBSCRIBERS.map(async ({ daysAgo, locale, name, source }) => {
      const { email } = demoPerson(name)
      const subscribedAt = daysBefore({ days: daysAgo, now })

      await db
        .insert(newsletterSubscriber)
        .values({
          createdAt: subscribedAt,
          email,
          id: demoId(`subscriber:${email}`),
          locale,
          source,
          status: NEWSLETTER_STATUS.SUBSCRIBED,
          subscribedAt,
          unsubscribeToken: token(email),
          updatedAt: subscribedAt,
        })
        .onConflictDoUpdate({
          set: { createdAt: subscribedAt, status: NEWSLETTER_STATUS.SUBSCRIBED, subscribedAt },
          target: newsletterSubscriber.email,
        })
    }),
  )

  return `Demo newsletter subscribers: ${String(DEMO_SUBSCRIBERS.length)}`
}
