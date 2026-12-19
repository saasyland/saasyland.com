import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

type NewsletterSubscriberStatus = NewsletterSubscriber["listRow"]["status"]

const NEWSLETTER_SUBSCRIBER_STATUS_BADGES: Record<NewsletterSubscriberStatus, BadgeVariant> = {
  [NEWSLETTER_STATUS.PENDING]: "warning",
  [NEWSLETTER_STATUS.SUBSCRIBED]: "accent",
  [NEWSLETTER_STATUS.UNSUBSCRIBED]: "neutral",
}

export const NewsletterSubscriberStatusCell = ({ status }: { readonly status: NewsletterSubscriberStatus }): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.subscribers.status")

  return <Badge variant={NEWSLETTER_SUBSCRIBER_STATUS_BADGES[status]}>{t(status)}</Badge>
}
