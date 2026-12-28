import type { JSX } from "react"

import { useMutation } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { unsubscribeFromNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.NEWSLETTER.UNSUBSCRIBE)

export const NewsletterUnsubscribePrompt = (): JSX.Element => {
  const t = useTranslations("pages.newsletter.unsubscribe")
  const errorMessage = useErrorMessage()
  const navigate = route.useNavigate()

  const { token = "" } = route.useSearch()

  const unsubscribe = useMutation({
    ...unsubscribeFromNewsletterMutation,

    onSuccess: async () => {
      await navigate({ replace: true, search: { status: NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.SUCCESS } })
    },
  })

  return (
    <ContentPage lead={t("prompt.body")} title={t("prompt.title")}>
      <Button
        className={cn("mt-10", ctaVariants({ variant: "primary" }))}
        isPending={unsubscribe.isPending}
        onPress={() => {
          unsubscribe.mutate({ token })
        }}
      >
        {unsubscribe.isPending && <Spinner />}
        {t("prompt.action")}
      </Button>
      <p className="mt-4 min-h-5 text-body-sm text-pretty text-destructive" role="alert">
        {unsubscribe.isError && errorMessage(unsubscribe.error)}
      </p>
    </ContentPage>
  )
}
