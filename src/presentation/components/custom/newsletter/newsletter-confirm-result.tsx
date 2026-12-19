import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import {
  CONFIRMATION_STATUS,
  CONFIRMATION_WINDOW_IN_HOURS,
  type ConfirmationStatus,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { NEWSLETTER_SENDING } from "~/src/data/newsletter"

import { BackHomeLink } from "~/src/presentation/components/custom/back-home-link"
import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { CtaLink } from "~/src/presentation/components/custom/cta-link"

import { ROUTES } from "~/src/routes"

export const NewsletterConfirmResult = ({ status }: { readonly status: ConfirmationStatus }): JSX.Element => {
  const t = useTranslations("pages.newsletter.confirm")

  return (
    <ContentPage
      lead={t(`${status}.body`, { hours: CONFIRMATION_WINDOW_IN_HOURS, sending: NEWSLETTER_SENDING })}
      title={t(`${status}.title`)}
    >
      <p className="mt-6 max-w-2xl text-body-sm text-pretty text-muted-foreground">{t(`${status}.note`)}</p>
      <div className="mt-10">
        {status === CONFIRMATION_STATUS.CONFIRMED && (
          <CtaLink variant="primary" to={ROUTES.HOME}>
            {t("confirmed.action")}
          </CtaLink>
        )}
        {status !== CONFIRMATION_STATUS.CONFIRMED && <BackHomeLink />}
      </div>
    </ContentPage>
  )
}
