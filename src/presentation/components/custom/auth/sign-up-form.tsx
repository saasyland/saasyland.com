import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useRouter } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { showFieldError, submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { accountZodSchemas } from "~/src/modules/account/account.zod"

import { useSignUp } from "~/src/hooks/auth/use-sign-up"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { EmailSuggestion } from "~/src/presentation/components/custom/auth/email-suggestion"
import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

const EMAIL_SUGGESTION_ID = "sign-up-email-suggestion"

const TEXT_FIELDS = [
  { describedBy: "sign-up-name-error", name: "name", type: "text" },
  { describedBy: `sign-up-email-error ${EMAIL_SUGGESTION_ID}`, name: "email", type: "email" },
] as const

export const SignUpForm = (): JSX.Element => {
  const t = useTranslations()
  const errorMessage = useErrorMessage()
  const signUp = useSignUp()

  const router = useRouter()

  const form = useForm({
    defaultValues: { email: "", name: "", password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      signUp.mutate(
        { ...value, callbackURL: router.buildLocation({ to: ROUTES.AUTH.CALLBACK }).publicHref },
        {
          onError: (error) => {
            if (error.message === ERROR_CODES.PASSWORD_COMPROMISED.code) {
              showFieldError({
                fieldError: { controlId: "sign-up-password", field: "password", message: AUTH.ERROR_MESSAGES.PASSWORD_COMPROMISED },
                form: formApi,
              })
            }
          },
        },
      )
    },

    validators: { onChange: accountZodSchemas.signUpWithPassword },
  })

  return (
    <form
      className="flex flex-col gap-6"
      id="sign-up-form"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <FieldGroup>
        {TEXT_FIELDS.map(({ describedBy, name, type }) => (
          <form.Field key={name} name={name}>
            {(field) => {
              const isInvalid = isFieldInvalid(field)

              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel className="text-body-sm text-foreground" htmlFor={`sign-up-${name}`}>
                    {t(`pages.auth.sign-up.form.${name}`)}
                  </FieldLabel>
                  <Input
                    aria-describedby={describedBy}
                    aria-invalid={isInvalid}
                    autoComplete={name}
                    className={AUTH_FIELD_CLASSES.INPUT}
                    id={`sign-up-${name}`}
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value)
                    }}
                    placeholder={t(`auth.form.placeholders.${name}`)}
                    type={type}
                    value={field.state.value}
                  />
                  {isInvalid && (
                    <ValidationFieldError
                      id={`sign-up-${name}-error`}
                      message={fieldErrorMessage(field.state.meta.errors)}
                      namespace={NAMESPACES.AUTH.VALIDATIONS}
                      values={AUTH.LIMITS}
                    />
                  )}
                  {name === "email" && (
                    <EmailSuggestion
                      email={field.state.value}
                      id={EMAIL_SUGGESTION_ID}
                      isShown={field.state.meta.isBlurred}
                      onAccept={(email) => {
                        field.handleChange(email)
                      }}
                    />
                  )}
                </Field>
              )
            }}
          </form.Field>
        ))}
        <form.Field name="password">
          {(field) => {
            const isInvalid = isFieldInvalid(field)

            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel className="text-body-sm text-foreground" htmlFor="sign-up-password">
                  {t("pages.auth.sign-up.form.password")}
                </FieldLabel>
                <PasswordInput
                  aria-describedby="sign-up-password-error sign-up-password-requirements"
                  aria-invalid={isInvalid}
                  autoComplete="new-password"
                  id="sign-up-password"
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  value={field.state.value}
                />
                {isInvalid && (
                  <ValidationFieldError
                    id="sign-up-password-error"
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

      <form.Subscribe selector={(state) => state.values.password}>
        {(password) => <PasswordRequirements id="sign-up-password-requirements" password={password} />}
      </form.Subscribe>

      {signUp.error && signUp.error.message !== ERROR_CODES.PASSWORD_COMPROMISED.code && <AuthError message={errorMessage(signUp.error)} />}

      <Button
        aria-label={t("pages.auth.sign-up.form.submit")}
        className={AUTH_FIELD_CLASSES.SUBMIT}
        id="sign-up-form-submit-button"
        isPending={signUp.isPending}
        type="submit"
      >
        {signUp.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {signUp.isPending ? t("pages.auth.sign-up.form.submitting") : t("pages.auth.sign-up.form.submit")}
      </Button>
    </form>
  )
}
