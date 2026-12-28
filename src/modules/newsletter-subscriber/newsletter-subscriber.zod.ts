import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

const subscribeToNewsletter = authZodSchemas.emailForm.extend({
  locale: fieldsZodSchemas.locale,
  source: zod.enum(NEWSLETTER_SUBSCRIBER.SOURCES).optional(),
} satisfies ColumnFields<typeof newsletterSubscriber>)

const tokenInput = zod.object({
  token: zod.string().length(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH, { error: "tokenInvalid" }),
})

const setNewsletterSubscription = zod
  .object({ locale: fieldsZodSchemas.locale } satisfies ColumnFields<typeof newsletterSubscriber>)
  .extend({ isSubscribed: zod.boolean() })

const subscriberFilters = zod.object({
  createdAt: fieldsZodSchemas.dateRange.optional(),
  locale: paginationZodSchemas.choicesFilter(I18N.SUPPORTED_LOCALES).optional(),
  source: paginationZodSchemas.choicesFilter(NEWSLETTER_SUBSCRIBER.SOURCES).optional(),
  status: paginationZodSchemas.choicesFilter(NEWSLETTER_SUBSCRIBER.STATUSES).optional(),
  subscribedAt: fieldsZodSchemas.dateRange.optional(),
})

const listNewsletterSubscribers = paginationZodSchemas.gridRequest.extend({
  filters: subscriberFilters.default({}),
  sorting: paginationZodSchemas.sorting(NEWSLETTER_SUBSCRIBER.SORT_COLUMNS),
})

export const newsletterSubscriberZodSchemas = {
  listNewsletterSubscribers,
  setNewsletterSubscription,
  subscribeToNewsletter,
  tokenInput,
}
