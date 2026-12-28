import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { ROUTES } from "~/src/routes"

export const NewsletterUnsubscribeResult = ({ status }: { readonly status: NewsletterSubscriber["unsubscribeStatus"] }): JSX.Element => {
  const t = useTranslations("pages.newsletter.unsubscribe")

  return (
    <ContentPage lead={t(`${status}.body`)} title={t(`${status}.title`)}>
      <p className="mt-6 max-w-2xl text-body-sm text-pretty text-muted-foreground">{t("note")}</p>
      <Link
        className="mt-10 inline-block rounded-sm text-body-sm font-medium text-foreground underline underline-offset-4 transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        to={ROUTES.HOME}
      >
        {t("resubscribe")}
      </Link>
    </ContentPage>
  )
}
