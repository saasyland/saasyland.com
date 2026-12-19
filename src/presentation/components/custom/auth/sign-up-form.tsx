import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { Loader2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constants"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { signUpWithPasswordSchema } from "~/src/integrations/better-auth/auth.zod"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { showFieldError, submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useSignUp } from "~/src/hooks/use-sign-up"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/theme/auth-forms"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { EmailSuggestion } from "~/src/presentation/components/custom/auth/email-suggestion"
import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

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

  const { hrefWithRedirect } = useAuthRedirect()

  const form = useForm({
    defaultValues: { email: "", name: "", password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      signUp.mutate(
        { ...value, callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK) },
        {
          onError: (error) => {
            if (error.message === AUTH_ERRORS.PASSWORD_COMPROMISED) {
              showFieldError({ fieldError: { controlId: "sign-up-password", field: "password", message: error.message }, form: formApi })
            }
          },
        },
      )
    },

    validators: { onChange: signUpWithPasswordSchema },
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
                      namespace="auth.validations"
                      params={AUTH_VALIDATION_PARAMS}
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
                    namespace="auth.validations"
                    params={AUTH_VALIDATION_PARAMS}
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

      {signUp.error !== null && signUp.error.message !== AUTH_ERRORS.PASSWORD_COMPROMISED && (
        <AuthError message={errorMessage(signUp.error)} />
      )}

      <Button
        aria-label={t("pages.auth.sign-up.form.submit")}
        className={AUTH_FIELD_CLASSES.SUBMIT}
        id="sign-up-form-submit-button"
        isPending={signUp.isPending}
        type="submit"
      >
        {signUp.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {t(signUp.isPending ? "pages.auth.sign-up.form.submitting" : "pages.auth.sign-up.form.submit")}
      </Button>
    </form>
  )
}
