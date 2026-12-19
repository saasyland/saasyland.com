import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

export const NewsletterSubscriberSourceCell = ({ source }: Readonly<Pick<NewsletterSubscriber["listRow"], "source">>): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.subscribers.source")

  return <span className="text-sm text-muted-foreground">{t(source)}</span>
}
