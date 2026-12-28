import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const NEWSLETTER_SUBSCRIBER_STATUS_BADGES: Record<NewsletterSubscriber["listRow"]["status"], BadgeVariant> = {
  [NEWSLETTER_SUBSCRIBER.STATUS.PENDING]: "warning",
  [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED]: "accent",
  [NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED]: "neutral",
}

export const NewsletterSubscriberStatusCell = ({ status }: { readonly status: NewsletterSubscriber["listRow"]["status"] }): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.subscribers.status")

  return <Badge variant={NEWSLETTER_SUBSCRIBER_STATUS_BADGES[status]}>{t(status)}</Badge>
}
