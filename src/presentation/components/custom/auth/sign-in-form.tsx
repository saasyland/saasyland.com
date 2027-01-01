import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { Loader2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { accountZodSchemas } from "~/src/modules/account/account.zod"

import { useLastLoginMethod } from "~/src/hooks/auth/use-last-login-method"
import { usePrefilledEmail } from "~/src/hooks/auth/use-prefilled-email"
import { useSignInRequest } from "~/src/hooks/auth/use-sign-in-request"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { LastUsedBadge } from "~/src/presentation/components/custom/auth/last-used-badge"
import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { SignInForgotPasswordLink } from "~/src/presentation/components/custom/auth/sign-in-forgot-password-link"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

export const SignInForm = (): JSX.Element => {
  const t = useTranslations()
  const prefilledEmail = usePrefilledEmail()

  const isLastUsed = useLastLoginMethod()
  const signIn = useSignInRequest()
  const errorMessage = useErrorMessage()

  const form = useForm({
    defaultValues: { email: prefilledEmail, password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      signIn.mutate(value)
    },

    validators: { onChange: accountZodSchemas.signInWithPassword },
  })

  return (
    <form
      className="flex flex-col gap-6"
      id="sign-in-form"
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
                <div className="flex items-center justify-between gap-4">
                  <FieldLabel className="text-body-sm text-foreground" htmlFor="sign-in-email">
                    {t("pages.auth.sign-in.form.email")}
                  </FieldLabel>
                  {isLastUsed(AUTH.LOGIN_METHOD.EMAIL) && <LastUsedBadge />}
                </div>
                <Input
                  aria-describedby="sign-in-email-error"
                  aria-invalid={isInvalid}
                  autoComplete="email"
                  className={AUTH_FIELD_CLASSES.INPUT}
                  id="sign-in-email"
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  placeholder={t("auth.form.placeholders.email")}
                  type="email"
                  value={field.state.value}
                />
                {isInvalid && (
                  <ValidationFieldError
                    id="sign-in-email-error"
                    message={fieldErrorMessage(field.state.meta.errors)}
                    namespace={NAMESPACES.AUTH.VALIDATIONS}
                    values={AUTH.LIMITS}
                  />
                )}
              </Field>
            )
          }}
        </form.Field>
        <form.Field name="password">
          {(field) => {
            const isInvalid = isFieldInvalid(field)

            return (
              <Field data-invalid={isInvalid}>
                <div className="flex items-center justify-between gap-4">
                  <FieldLabel className="text-body-sm text-foreground" htmlFor="sign-in-password">
                    {t("pages.auth.sign-in.form.password")}
                  </FieldLabel>
                  <form.Subscribe selector={(state) => state.values.email}>
                    {(email) => (
                      <SignInForgotPasswordLink
                        email={email}
                        isEmphasized={signIn.error?.message === ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.code}
                      />
                    )}
                  </form.Subscribe>
                </div>
                <PasswordInput
                  aria-describedby="sign-in-password-error"
                  aria-invalid={isInvalid}
                  autoComplete="current-password"
                  id="sign-in-password"
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  value={field.state.value}
                />
                {isInvalid && (
                  <ValidationFieldError
                    id="sign-in-password-error"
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

      {signIn.error && signIn.error.message !== ERROR_CODES.EMAIL_NOT_VERIFIED.code && <AuthError message={errorMessage(signIn.error)} />}

      <Button
        aria-label={t("pages.auth.sign-in.form.submit")}
        className={AUTH_FIELD_CLASSES.SUBMIT}
        data-testid="sign-in-form-submit-button"
        isPending={signIn.isPending}
        type="submit"
      >
        {signIn.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {signIn.isPending ? t("pages.auth.sign-in.form.submitting") : t("pages.auth.sign-in.form.submit")}
      </Button>
    </form>
  )
}
