import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

export const TwoFactorBackupCodeForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor.form")
  const errorMessage = useErrorMessage()

  const { finishSignIn } = useAuthRedirect()

  const verifyBackupCode = useMutation({
    ...verifyBackupCodeMutation,

    onSuccess: async () => {
      toast.success(t("success"))
      await finishSignIn()
    },
  })

  const form = useForm({
    defaultValues: { code: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      verifyBackupCode.mutate(value)
    },

    validators: { onChange: twoFactorZodSchemas.verifyBackupCode },
  })

  return (
    <form
      className="flex flex-col gap-6"
      id="two-factor-backup-form"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <form.Field name="code">
        {(field) => {
          const isInvalid = isFieldInvalid(field)

          return (
            <Field data-invalid={isInvalid}>
              <FieldLabel className="text-body-sm text-foreground" htmlFor="two-factor-backup-code">
                {t("backupCode")}
              </FieldLabel>
              <Input
                aria-describedby="two-factor-backup-code-error"
                aria-invalid={isInvalid}
                autoComplete="one-time-code"
                className="h-11 px-3 font-mono tracking-wider text-foreground transition-[border-color,box-shadow] duration-200 ease-exp"
                id="two-factor-backup-code"
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) => {
                  field.handleChange(event.target.value)
                }}
                value={field.state.value}
              />
              {isInvalid && (
                <ValidationFieldError
                  id="two-factor-backup-code-error"
                  message={fieldErrorMessage(field.state.meta.errors)}
                  namespace={NAMESPACES.AUTH.VALIDATIONS}
                  values={AUTH.LIMITS}
                />
              )}
            </Field>
          )
        }}
      </form.Field>

      {verifyBackupCode.error && <AuthError message={errorMessage(verifyBackupCode.error)} />}

      <Button
        className={AUTH_FIELD_CLASSES.SUBMIT}
        data-testid="two-factor-backup-submit-button"
        isPending={verifyBackupCode.isPending}
        type="submit"
      >
        {verifyBackupCode.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {verifyBackupCode.isPending ? t("submitting") : t("submit")}
      </Button>
    </form>
  )
}
