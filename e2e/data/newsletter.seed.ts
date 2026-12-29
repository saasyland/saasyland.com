import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { TEST_NEWSLETTER_READERS } from "~/e2e/data/newsletter"
import { SQL_NULL, json, literal } from "~/e2e/data/seed"
import { TABLE_ROWS } from "~/e2e/data/table-rows"
import type { E2e } from "~/e2e/e2e.types"

const unsubscribedStatement = ({ date, email, slug, token }: (typeof TABLE_ROWS)[number] & { readonly token: string }): string =>
  `INSERT INTO newsletter_subscriber (id, email, locale, source, status, unsubscribe_token, subscribed_at, unsubscribed_at, created_at, updated_at) VALUES (${literal(slug)}, ${literal(email)}, ${literal(I18N.DEFAULT_LOCALE)}, ${literal(NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER)}, ${literal(NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED)}, ${literal(token)}, ${date}, ${date}, ${date}, ${date}) ON CONFLICT(id) DO NOTHING;`

const issueStatement = ({ date, name, slug }: (typeof TABLE_ROWS)[number]): string =>
  `INSERT INTO newsletter_issue (id, subject, body, status, recipient_count, sent_count, sent_at, created_at, updated_at) VALUES (${literal(slug)}, ${json({ [I18N.DEFAULT_LOCALE]: name })}, ${json({ [I18N.DEFAULT_LOCALE]: name })}, ${literal(NEWSLETTER_ISSUE.STATUS.SENT)}, 0, 0, ${date}, ${date}, ${date}) ON CONFLICT(id) DO NOTHING;`

export const newsletterSeed = (): Promise<E2e["seed"]> => {
  const signedUp = Date.now() - TIME.MILLISECONDS_PER_DAY

  return Promise.resolve({
    objects: [],
    statements: [
      ...TEST_NEWSLETTER_READERS.map(({ email, id, locale, source, status, unsubscribeToken }) => {
        const confirmed = status === NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED ? String(signedUp) : SQL_NULL

        return `INSERT INTO newsletter_subscriber (id, email, locale, source, status, unsubscribe_token, subscribed_at, created_at, updated_at) VALUES (${literal(id)}, ${literal(email)}, ${literal(locale)}, ${literal(source)}, ${literal(status)}, ${literal(unsubscribeToken)}, ${confirmed}, ${signedUp}, ${signedUp}) ON CONFLICT(id) DO UPDATE SET locale = excluded.locale, status = excluded.status, subscribed_at = excluded.subscribed_at, unsubscribed_at = NULL;`
      }),
      ...TABLE_ROWS.map((row, index) =>
        unsubscribedStatement({
          ...row,
          token: String(index + TEST_NEWSLETTER_READERS.length + 1).repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH),
        }),
      ),
      ...TABLE_ROWS.map((row) => issueStatement(row)),
    ],
  })
}
