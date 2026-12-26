import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CONFIRMATION_STATUS, type ConfirmationStatus } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { BackHomeLink } from "~/src/presentation/components/custom/navigation/back-home-link"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const NewsletterConfirmAction = ({ status }: { readonly status: ConfirmationStatus }): JSX.Element => {
  const t = useTranslations("pages.newsletter.confirm")

  if (status === CONFIRMATION_STATUS.CONFIRMED) {
    return (
      <CtaLink to={ROUTES.HOME} variant="primary">
        {t("confirmed.action")}
      </CtaLink>
    )
  }

  return <BackHomeLink />
}
