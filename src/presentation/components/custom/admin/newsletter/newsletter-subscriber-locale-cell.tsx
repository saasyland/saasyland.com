import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

export const NewsletterSubscriberLocaleCell = ({ locale }: Readonly<Pick<NewsletterSubscriber["listRow"], "locale">>): JSX.Element => {
  const t = useTranslations("locales")

  return <span className="text-sm text-muted-foreground">{t(locale)}</span>
}
