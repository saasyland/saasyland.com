import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { TEST_NEWSLETTER_READERS } from "~/e2e/data/newsletter"
import { type TestSeed, literal } from "~/e2e/data/seed"

export const newsletterSeed = (): Promise<TestSeed> => {
  const signedUp = Date.now() - MILLISECONDS_PER_DAY

  return Promise.resolve({
    objects: [],
    statements: TEST_NEWSLETTER_READERS.map(({ email, id, locale, source, status, unsubscribeToken }) => {
      const confirmed = status === NEWSLETTER_STATUS.SUBSCRIBED ? String(signedUp) : "NULL"

      return `INSERT INTO newsletter_subscriber (id, email, locale, source, status, unsubscribe_token, subscribed_at, created_at, updated_at) VALUES (${literal(id)}, ${literal(email)}, ${literal(locale)}, ${literal(source)}, ${literal(status)}, ${literal(unsubscribeToken)}, ${confirmed}, ${signedUp}, ${signedUp}) ON CONFLICT(id) DO UPDATE SET locale = excluded.locale, status = excluded.status, subscribed_at = excluded.subscribed_at, unsubscribed_at = NULL;`
    }),
  })
}
