import { type JSX, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import { VERIFY_EMAIL_STATUS } from "~/src/modules/verification/verification.constants"
import { verificationZodSchemas } from "~/src/modules/verification/verification.zod"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useEmailConfirmed } from "~/src/hooks/use-email-confirmed"
import { useEmailLinkResend } from "~/src/hooks/use-email-link-resend"
import { useVerifyEmailState } from "~/src/hooks/use-verify-email-state"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/theme/auth-forms"

import { cn } from "~/src/lib/cn"

import { Button, buttonVariants } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"
import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

import { ROUTES } from "~/src/routes"

const fieldSchema = verificationZodSchemas.sendVerificationEmail.pick({ email: true })

const SECONDARY_LINK_CLASS =
  "inline-flex h-11 items-center justify-center self-center text-body-sm text-muted-foreground underline-offset-4 transition-colors duration-200 ease-exp hover:text-foreground hover:underline"

export const VerifyEmailForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.verify-email")
  const resend = useEmailLinkResend(sendVerificationEmailMutation)
  const [isChanging, setIsChanging] = useState(false)

  const { address, signedIn, status, unconfirmedEmail } = useVerifyEmailState()
  const { finishSignIn, hrefWithRedirect, redirect } = useAuthRedirect()

  useEmailConfirmed({
    awaitsSignIn: true,

    onConfirmed: () => {
      void finishSignIn()
    },
  })

  const hasAddress = address.length > 0
  const asksForEmail = !signedIn && (!hasAddress || isChanging)
  const signInSearch = { ...(hasAddress && { email: address }), redirect }

  const form = useForm({
    defaultValues: { email: address },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      resend.send({
        callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK),
        email: unconfirmedEmail.length > 0 ? unconfirmedEmail : value.email,
      })
    },

    validators: { onChange: fieldSchema },
  })

  if (status === VERIFY_EMAIL_STATUS.CONFIRMED) {
    return (
      <div className="mt-10 flex flex-col gap-6">
        <Link className={cn(buttonVariants(), AUTH_FIELD_CLASSES.SUBMIT)} search={signInSearch} to={ROUTES.AUTH.SIGN_IN}>
          {t("confirmed.signIn")}
        </Link>
      </div>
    )
  }

  return (
    <div className="mt-10 flex flex-col gap-3">
      {signedIn && isChanging && (
        <ChangeEmailForm
          onDone={() => {
            setIsChanging(false)
          }}
        />
      )}
      {!(signedIn && isChanging) && (
        <form
          className="flex flex-col gap-3"
          method="post"
          noValidate
          onSubmit={(event) => {
            void submitForm({ event, form })
          }}
        >
          {asksForEmail && (
            <form.Field name="email">
              {(field) => {
                const isInvalid = isFieldInvalid(field)

                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel className="text-body-sm text-foreground" htmlFor="verify-email-email">
                      {t("form.email")}
                    </FieldLabel>
                    <Input
                      aria-describedby="verify-email-email-error"
                      aria-invalid={isInvalid}
                      autoComplete="email"
                      className={AUTH_FIELD_CLASSES.INPUT}
                      id="verify-email-email"
                      name={field.name}
                      onBlur={field.handleBlur}
                      onChange={(event) => {
                        field.handleChange(event.target.value)
                      }}
                      placeholder={t("form.emailPlaceholder")}
                      type="email"
                      value={field.state.value}
                    />
                    {isInvalid && (
                      <ValidationFieldError
                        id="verify-email-email-error"
                        message={fieldErrorMessage(field.state.meta.errors)}
                        namespace="auth.validations"
                        params={AUTH_VALIDATION_PARAMS}
                      />
                    )}
                  </Field>
                )
              }}
            </form.Field>
          )}
          <ResendLinkButton className="w-full" cooldownSeconds={resend.cooldownSeconds} isPending={resend.isPending}>
            {t(`${status}.send`)}
          </ResendLinkButton>
          <ResendLinkStatus accountKnown={signedIn} outcome={resend.outcome} />
        </form>
      )}
      {!isChanging && hasAddress && (
        <Button
          className="h-11 px-5 text-body-sm"
          onPress={() => {
            form.setFieldValue("email", "", { dontUpdateMeta: true, dontValidate: true })
            setIsChanging(true)
          }}
          variant="ghost"
        >
          {t("form.useDifferentEmail")}
        </Button>
      )}
      {!signedIn && (
        <Link className={SECONDARY_LINK_CLASS} search={signInSearch} to={ROUTES.AUTH.SIGN_IN}>
          {t("form.backToSignIn")}
        </Link>
      )}
    </div>
  )
}
