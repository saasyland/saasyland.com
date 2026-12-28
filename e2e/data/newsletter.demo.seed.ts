import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { DEMO_PEOPLE, daysBefore, demoId } from "~/e2e/data/demo"
import type { E2e } from "~/e2e/e2e.types"

const DEMO_SUBSCRIBERS = [
  { daysAgo: 52, locale: I18N.SUPPORTED_LOCALE.EN_US, person: DEMO_PEOPLE.MAYA_CHEN, source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER },
  { daysAgo: 46, locale: I18N.SUPPORTED_LOCALE.DE_DE, person: DEMO_PEOPLE.JONAS_WEBER, source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG },
  { daysAgo: 41, locale: I18N.SUPPORTED_LOCALE.IT_IT, person: DEMO_PEOPLE.SOFIA_ROSSI, source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER },
  { daysAgo: 35, locale: I18N.SUPPORTED_LOCALE.PL_PL, person: DEMO_PEOPLE.ZOFIA_NOWAK, source: NEWSLETTER_SUBSCRIBER.SOURCE.APP },
  { daysAgo: 25, locale: I18N.SUPPORTED_LOCALE.UK_UA, person: DEMO_PEOPLE.OLENA_KOVALENKO, source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG },
  { daysAgo: 20, locale: I18N.SUPPORTED_LOCALE.PT_BR, person: DEMO_PEOPLE.TOMAS_SILVA, source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER },
  { daysAgo: 18, locale: I18N.SUPPORTED_LOCALE.JA_JP, person: DEMO_PEOPLE.YUKI_TANAKA, source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG },
  { daysAgo: 13, locale: I18N.SUPPORTED_LOCALE.DE_DE, person: DEMO_PEOPLE.LENA_FISCHER, source: NEWSLETTER_SUBSCRIBER.SOURCE.APP },
  { daysAgo: 9, locale: I18N.SUPPORTED_LOCALE.FR_FR, person: DEMO_PEOPLE.CHLOE_BERNARD, source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER },
  { daysAgo: 6, locale: I18N.SUPPORTED_LOCALE.PL_PL, person: DEMO_PEOPLE.JULIA_KOWALSKA, source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG },
  { daysAgo: 3, locale: I18N.SUPPORTED_LOCALE.EN_US, person: DEMO_PEOPLE.DANIEL_KIM, source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER },
  { daysAgo: 0, locale: I18N.SUPPORTED_LOCALE.ES_ES, person: DEMO_PEOPLE.MATEO_GARCIA, source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG },
] as const

const token = (email: string): string =>
  [demoId(email), demoId(`${email}:token`)].join("").replaceAll("-", "").slice(0, NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

export const seedDemoSubscribers: E2e["demoSeed"] = async (now) => {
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
          status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
          subscribedAt,
          unsubscribeToken: token(email),
          updatedAt: subscribedAt,
        })
        .onConflictDoUpdate({
          set: { createdAt: subscribedAt, status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, subscribedAt },
          target: newsletterSubscriber.email,
        })
    }),
  )

  return `Demo newsletter subscribers: ${DEMO_SUBSCRIBERS.length}`
}
