import { type JSX, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { useRouter } from "@tanstack/react-router"
import { Loader2, MailCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import type { User } from "~/src/modules/user/user.types"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { useEmailLinkResend } from "~/src/hooks/auth/use-email-link-resend"
import { usePrefilledEmail } from "~/src/hooks/auth/use-prefilled-email"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/auth/address-tags"
import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

export const ForgotPasswordForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.forgot-password")
  const prefilledEmail = usePrefilledEmail()
  const resetLink = useEmailLinkResend(requestPasswordResetMutation)
  const [isChangingEmail, setIsChangingEmail] = useState(false)

  const router = useRouter()

  const request = (email: User["select"]["email"]) => {
    setIsChangingEmail(false)
    resetLink.send({ email, redirectTo: router.buildLocation({ to: ROUTES.AUTH.RESET_PASSWORD }).publicHref })
  }

  const form = useForm({
    defaultValues: { email: prefilledEmail },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      request(value.email)
    },

    validators: { onChange: authZodSchemas.emailForm },
  })

  if (isChangingEmail || resetLink.outcome.status === VERIFICATION.RESEND.STATUS.IDLE) {
    return (
      <form
        className="flex flex-col gap-6"
        id="forgot-password-form"
        method="post"
        noValidate
        onSubmit={(event) => {
          void submitForm({ event, form })
        }}
      >
        <FieldGroup>
          <form.Field name="email">
            {(field) => {
              const isInvalid = isFieldInvalid(field)

              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel className="text-body-sm text-foreground" htmlFor="forgot-password-email">
                    {t("form.email")}
                  </FieldLabel>
                  <Input
                    aria-describedby="forgot-password-email-error"
                    aria-invalid={isInvalid}
                    autoComplete="email"
                    className={AUTH_FIELD_CLASSES.INPUT}
                    id="forgot-password-email"
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value)
                    }}
                    type="email"
                    value={field.state.value}
                  />
                  {isInvalid && (
                    <ValidationFieldError
                      id="forgot-password-email-error"
                      message={fieldErrorMessage(field.state.meta.errors)}
                      namespace={NAMESPACES.AUTH.VALIDATIONS}
                      values={AUTH.LIMITS}
                    />
                  )}
                </Field>
              )
            }}
          </form.Field>
        </FieldGroup>

        <Button
          aria-label={t("form.submit")}
          className={AUTH_FIELD_CLASSES.SUBMIT}
          data-testid="forgot-password-form-submit-button"
          isPending={resetLink.isPending}
          type="submit"
        >
          {resetLink.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
          {resetLink.isPending ? t("form.submitting") : t("form.submit")}
        </Button>
      </form>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <MailCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-ring" strokeWidth={2} />
        <form.Subscribe selector={(state) => state.values.email}>
          {(email) => (
            <p className="text-body-sm text-pretty text-muted-foreground">
              {t.rich("sent.description", { ...ADDRESS_TAGS, email, hours: AUTH.EMAIL_LINK_LIFETIME_HOURS })}
            </p>
          )}
        </form.Subscribe>
      </div>
      <ResendLinkButton
        className="w-full"
        cooldownSeconds={resetLink.cooldownSeconds}
        isPending={resetLink.isPending}
        onPress={() => {
          request(form.state.values.email)
        }}
        variant="outline"
      >
        {t("sent.resend")}
      </ResendLinkButton>
      <ResendLinkStatus accountKnown={false} outcome={resetLink.outcome} />
      <Button
        className="h-11 px-5 text-body-sm"
        onPress={() => {
          form.setFieldValue("email", "", { dontUpdateMeta: true, dontValidate: true })
          setIsChangingEmail(true)
        }}
        variant="ghost"
      >
        {t("sent.useDifferentEmail")}
      </Button>
    </div>
  )
}
