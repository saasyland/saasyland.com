import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ArrowRight } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { NEWSLETTER_SUBSCRIBER_QUERY_KEYS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { subscribeToNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/subscribe-to-newsletter"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormConfirmation } from "~/src/hooks/use-form-confirmation"

import { cn } from "~/src/lib/cn"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { FormConfirmation } from "~/src/presentation/components/custom/form-confirmation"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const emailSchema = newsletterSubscriberZodSchemas.subscribeToNewsletter.pick({ email: true })

export const NewsletterForm = (): JSX.Element => {
  const t = useTranslations("components.custom.newsletter-form")
  const inputId = useId()
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const confirmation = useFormConfirmation()

  const subscribe = useMutation({
    ...subscribeToNewsletterMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onMutate: () => {
      confirmation.clear()
    },

    onSuccess: ({ status }) => {
      confirmation.confirm(t(status))

      return queryClient.invalidateQueries({ queryKey: NEWSLETTER_SUBSCRIBER_QUERY_KEYS.ALL })
    },
  })

  const form = useForm({
    defaultValues: { email: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value, formApi }) => {
      subscribe.mutate(
        { email: value.email, locale: getCurrentLocale() },
        {
          onSuccess: () => {
            formApi.reset()
          },
        },
      )
    },

    validators: { onChange: emailSchema },
  })

  return (
    <form
      className="mt-6"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <form.Field name="email">
        {(field) => {
          const isInvalid = isFieldInvalid(field)

          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel className="sr-only" htmlFor={inputId}>
                {t("label")}
              </FieldLabel>
              <div
                className={cn("flex items-center gap-4 border-b transition-colors duration-200 ease-exp", {
                  "border-border focus-within:border-foreground": !isInvalid,
                  "border-destructive": isInvalid,
                })}
              >
                <Input
                  aria-describedby={`${inputId}-error`}
                  aria-invalid={isInvalid}
                  autoComplete="email"
                  className="h-11 rounded-none border-0 bg-transparent px-3 font-sans text-body-sm font-medium text-foreground focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent"
                  disabled={subscribe.isPending}
                  id={inputId}
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  placeholder={t("placeholder")}
                  type="email"
                  value={field.state.value}
                />
                <Button
                  className="group/cta h-11 shrink-0 gap-2 px-0 font-sans text-body-sm font-semibold text-foreground hover:bg-transparent hover:text-muted-foreground"
                  isPending={subscribe.isPending}
                  type="submit"
                  variant="ghost"
                >
                  {subscribe.isPending && <Spinner />}
                  {subscribe.isPending ? t("submitting") : t("button")}
                  {!subscribe.isPending && (
                    <ArrowRight
                      aria-hidden
                      className="size-4 transition-transform duration-200 ease-exp group-hover/cta:translate-x-0.5"
                      strokeWidth={1.5}
                    />
                  )}
                </Button>
              </div>
              <div className="min-h-5 text-spec">
                {isInvalid && (
                  <ValidationFieldError
                    id={`${inputId}-error`}
                    message={fieldErrorMessage(field.state.meta.errors)}
                    namespace="auth.validations"
                    params={AUTH_VALIDATION_PARAMS}
                  />
                )}
                <FormConfirmation ref={confirmation.ref}>{confirmation.message}</FormConfirmation>
              </div>
            </Field>
          )
        }}
      </form.Field>
    </form>
  )
}
