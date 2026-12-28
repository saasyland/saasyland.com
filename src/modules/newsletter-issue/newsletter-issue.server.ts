import "@tanstack/react-start/server-only"

import { type SQL, eq, gt, lte } from "drizzle-orm"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

export const issueAudience = (createdAt: Date): SQL[] => [
  eq(newsletterSubscriber.status, NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED),
  lte(newsletterSubscriber.subscribedAt, createdAt),
]

export const afterRecipient = (recipientId: string | null): SQL[] => (recipientId ? [gt(newsletterSubscriber.id, recipientId)] : [])
