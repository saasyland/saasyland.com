import { type JSX, useId } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { NEWSLETTER_SUBSCRIBER_QUERY_KEYS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { setNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/set-newsletter-subscription"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"
import { Switch } from "~/src/presentation/components/shadcn/switch"

import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

export const NewsletterCard = (): JSX.Element => {
  const t = useTranslations("components.custom.newsletter-card")
  const descriptionId = useId()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { confirmed } = useEmailVerification()
  const { isSubscribed } = useSuspenseQuery(getNewsletterSubscriptionQuery).data

  const setSubscription = useMutation({
    ...setNewsletterSubscriptionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: NEWSLETTER_SUBSCRIBER_QUERY_KEYS.SUBSCRIPTION })
      toast.success(result.isSubscribed ? t("subscribed") : t("unsubscribed"))
    },
  })

  const canSubscribe = confirmed || isSubscribed

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent>
        <FieldTitle>
          <h3>{t("title")}</h3>
        </FieldTitle>
        <FieldDescription>{t("description")}</FieldDescription>
        <FieldDescription id={descriptionId}>{canSubscribe ? t("delivery") : t("unconfirmed")}</FieldDescription>
      </FieldContent>
      <div className={SETTINGS_ACTIONS_CLASS}>
        <Switch
          aria-describedby={descriptionId}
          aria-label={t("label")}
          isDisabled={setSubscription.isPending || !canSubscribe}
          isSelected={setSubscription.isPending ? setSubscription.variables.isSubscribed : isSubscribed}
          onChange={(selected) => {
            setSubscription.mutate({ isSubscribed: selected, locale: getCurrentLocale() })
          }}
        />
      </div>
    </Field>
  )
}
