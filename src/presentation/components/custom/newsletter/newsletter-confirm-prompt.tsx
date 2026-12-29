import type { JSX } from "react"

import { useMutation } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { confirmNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/confirm-newsletter-subscription"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.NEWSLETTER.CONFIRM)

export const NewsletterConfirmPrompt = (): JSX.Element => {
  const t = useTranslations("pages.newsletter.confirm")
  const errorMessage = useErrorMessage()
  const navigate = route.useNavigate()

  const { token = "" } = route.useSearch()

  const confirm = useMutation({
    ...confirmNewsletterSubscriptionMutation,

    onSuccess: async ({ confirmed }) => {
      await navigate({
        replace: true,
        search: {
          status: confirmed ? NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED : NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.EXPIRED,
        },
      })
    },
  })

  return (
    <ContentPage lead={t("prompt.body", { sending: NEWSLETTER_ISSUE.SENDING })} title={t("prompt.title")}>
      <Button
        className={cn("mt-10", ctaVariants({ variant: "primary" }))}
        isPending={confirm.isPending}
        onPress={() => {
          confirm.mutate({ token })
        }}
      >
        {confirm.isPending && <Spinner />}
        {t("prompt.action")}
      </Button>
      <p className="mt-4 min-h-5 text-body-sm text-pretty text-destructive" role="alert">
        {confirm.isError && errorMessage(confirm.error)}
      </p>
    </ContentPage>
  )
}
