import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { BackHomeLink } from "~/src/presentation/components/custom/navigation/back-home-link"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const NewsletterConfirmAction = ({ status }: { readonly status: NewsletterSubscriber["confirmationStatus"] }): JSX.Element => {
  const t = useTranslations("pages.newsletter.confirm")

  if (status === NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED) {
    return (
      <CtaLink to={ROUTES.HOME} variant="primary">
        {t("confirmed.action")}
      </CtaLink>
    )
  }

  return <BackHomeLink />
}
