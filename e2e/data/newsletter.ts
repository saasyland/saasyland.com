import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

export const TEST_NEWSLETTER_READERS = [
  {
    email: "newsletter.reader@example.test",
    id: "test-newsletter-reader",
    locale: I18N.DEFAULT_LOCALE,
    source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER,
    status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
    unsubscribeToken: "1".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH),
  },
  {
    email: "=formula.reader@example.test",
    id: "test-newsletter-formula",
    locale: I18N.SUPPORTED_LOCALE.PL_PL,
    source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG,
    status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING,
    unsubscribeToken: "2".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH),
  },
] as const
