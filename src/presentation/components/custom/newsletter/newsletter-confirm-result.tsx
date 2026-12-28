import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { NewsletterConfirmAction } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-action"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

export const NewsletterConfirmResult = ({ status }: { readonly status: NewsletterSubscriber["confirmationStatus"] }): JSX.Element => {
  const t = useTranslations("pages.newsletter.confirm")

  return (
    <ContentPage
      lead={t(`${status}.body`, { hours: NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS, sending: NEWSLETTER_ISSUE.SENDING })}
      title={t(`${status}.title`)}
    >
      <p className="mt-6 max-w-2xl text-body-sm text-pretty text-muted-foreground">{t(`${status}.note`)}</p>
      <div className="mt-10">
        <NewsletterConfirmAction status={status} />
      </div>
    </ContentPage>
  )
}
