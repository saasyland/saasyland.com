import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import {
  NEWSLETTER_SOURCE,
  NEWSLETTER_STATUS,
  NEWSLETTER_TOKEN_LENGTH,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { DEMO_PEOPLE, type DemoPerson, type DemoSeed, daysBefore, demoId } from "~/e2e/data/demo"

const DEMO_SUBSCRIBERS = [
  { daysAgo: 52, locale: "en-US", person: DEMO_PEOPLE.MAYA_CHEN, source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 46, locale: "de-DE", person: DEMO_PEOPLE.JONAS_WEBER, source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 41, locale: "it-IT", person: DEMO_PEOPLE.SOFIA_ROSSI, source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 35, locale: "pl-PL", person: DEMO_PEOPLE.ZOFIA_NOWAK, source: NEWSLETTER_SOURCE.APP },
  { daysAgo: 25, locale: "uk-UA", person: DEMO_PEOPLE.OLENA_KOVALENKO, source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 20, locale: "pt-BR", person: DEMO_PEOPLE.TOMAS_SILVA, source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 18, locale: "ja-JP", person: DEMO_PEOPLE.YUKI_TANAKA, source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 13, locale: "de-DE", person: DEMO_PEOPLE.LENA_FISCHER, source: NEWSLETTER_SOURCE.APP },
  { daysAgo: 9, locale: "fr-FR", person: DEMO_PEOPLE.CHLOE_BERNARD, source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 6, locale: "pl-PL", person: DEMO_PEOPLE.JULIA_KOWALSKA, source: NEWSLETTER_SOURCE.BLOG },
  { daysAgo: 3, locale: "en-US", person: DEMO_PEOPLE.DANIEL_KIM, source: NEWSLETTER_SOURCE.FOOTER },
  { daysAgo: 0, locale: "es-ES", person: DEMO_PEOPLE.MATEO_GARCIA, source: NEWSLETTER_SOURCE.BLOG },
] as const satisfies readonly { daysAgo: number; locale: SupportedLocale; person: DemoPerson; source: string }[]

const token = (email: string): string =>
  [demoId(email), demoId(`${email}:token`)].join("").replaceAll("-", "").slice(0, NEWSLETTER_TOKEN_LENGTH)

export const seedDemoSubscribers: DemoSeed = async (now) => {
  const { db } = await import("~/src/integrations/drizzle-orm/drizzle.database")

  await Promise.all(
    DEMO_SUBSCRIBERS.map(async ({ daysAgo, locale, person: { email }, source }) => {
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
