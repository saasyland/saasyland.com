import { type JSX, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { Link, useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { useEmailConfirmed } from "~/src/hooks/auth/use-email-confirmed"
import { useEmailLinkResend } from "~/src/hooks/auth/use-email-link-resend"
import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"
import { useVerifyEmailState } from "~/src/hooks/auth/use-verify-email-state"

import { Button, buttonVariants } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"
import { ResendLinkButton } from "~/src/presentation/components/custom/auth/resend-link-button"
import { ResendLinkStatus } from "~/src/presentation/components/custom/auth/resend-link-status"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

export const VerifyEmailForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.verify-email")
  const resend = useEmailLinkResend(sendVerificationEmailMutation)
  const [isChanging, setIsChanging] = useState(false)

  const { address, signedIn, status, unconfirmedEmail } = useVerifyEmailState()
  const router = useRouter()
  const finishSignIn = useFinishSignIn()

  useEmailConfirmed({
    awaitsSignIn: true,

    onConfirmed: () => {
      void finishSignIn()
    },
  })

  const asksForEmail = !signedIn && (!address || isChanging)
  const signInSearch = address ? { email: address } : {}

  const form = useForm({
    defaultValues: { email: address ?? "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      resend.send({
        callbackURL: router.buildLocation({ to: ROUTES.AUTH.CALLBACK }).publicHref,
        email: unconfirmedEmail ?? value.email,
      })
    },

    validators: { onChange: authZodSchemas.emailForm },
  })

  if (status === VERIFICATION.VERIFY_EMAIL_STATUS.CONFIRMED) {
    return (
      <div className="mt-10 flex flex-col gap-6">
        <Link className={cn(buttonVariants(), AUTH_FIELD_CLASSES.SUBMIT)} search={signInSearch} to={ROUTES.AUTH.SIGN_IN}>
          {t("confirmed.signIn")}
        </Link>
      </div>
    )
  }

  if (signedIn && isChanging) {
    return (
      <div className="mt-10 flex flex-col gap-3">
        <ChangeEmailForm
          onDone={() => {
            setIsChanging(false)
          }}
        />
      </div>
    )
  }

  return (
    <div className="mt-10 flex flex-col gap-3">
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
                      namespace={NAMESPACES.AUTH.VALIDATIONS}
                      values={AUTH.LIMITS}
                    />
                  )}
                </Field>
              )
            }}
          </form.Field>
        )}
        <ResendLinkButton className="w-full" cooldownSeconds={resend.cooldownSeconds} isPending={resend.isPending} type="submit">
          {t(`${status}.send`)}
        </ResendLinkButton>
        <ResendLinkStatus accountKnown={signedIn} outcome={resend.outcome} />
      </form>
      {!isChanging && address && (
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
        <Link
          className="inline-flex h-11 items-center justify-center self-center text-body-sm text-muted-foreground underline-offset-4 transition-colors duration-200 ease-exp hover:text-foreground hover:underline"
          search={signInSearch}
          to={ROUTES.AUTH.SIGN_IN}
        >
          {t("form.backToSignIn")}
        </Link>
      )}
    </div>
  )
}
