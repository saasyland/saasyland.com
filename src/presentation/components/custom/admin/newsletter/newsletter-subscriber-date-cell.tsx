import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

export const NewsletterSubscriberDateCell = ({ date }: { readonly date: NewsletterSubscriber["listRow"]["subscribedAt"] }): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()

  if (date === null) {
    return <span className="text-sm text-muted-foreground">{t("pages.admin.newsletter.subscribers.notConfirmed")}</span>
  }

  return (
    <time className="text-sm text-muted-foreground" dateTime={date.toISOString()} title={t("auth.dates.dateTime", { value: date })}>
      {format.dateTime(date, "date")}
    </time>
  )
}
