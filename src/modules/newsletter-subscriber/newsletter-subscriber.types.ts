import type * as zod from "zod"

import type { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import type { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import type { listNewsletterSubscribers } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

export interface NewsletterSubscriber {
  select: typeof newsletterSubscriber.$inferSelect
  insert: typeof newsletterSubscriber.$inferInsert
  listRow: Awaited<ReturnType<typeof listNewsletterSubscribers>>["rows"][number]
  confirmationStatus: (typeof NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS)[keyof typeof NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS]
  unsubscribeStatus: (typeof NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS)[keyof typeof NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS]
  subscriberFilters: zod.output<typeof newsletterSubscriberZodSchemas.listNewsletterSubscribers>["filters"]
  getNewSubscribers: zod.input<typeof timeSeriesZodSchemas.period>
  listNewsletterSubscribers: zod.input<typeof newsletterSubscriberZodSchemas.listNewsletterSubscribers>
  setNewsletterSubscription: zod.input<typeof newsletterSubscriberZodSchemas.setNewsletterSubscription>
  subscribeToNewsletter: zod.input<typeof newsletterSubscriberZodSchemas.subscribeToNewsletter>
  tokenInput: zod.input<typeof newsletterSubscriberZodSchemas.tokenInput>
}
