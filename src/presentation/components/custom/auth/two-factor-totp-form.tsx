import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS, TWO_FACTOR_CODE_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { createOtpSlotIndices } from "~/src/modules/two-factor/two-factor.utils"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "~/src/presentation/components/shadcn/input-otp"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { AUTH_FIELD_CLASSES } from "~/src/presentation/components/custom/auth/auth-styles"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const totpSchema = twoFactorZodSchemas.verifyTotp.required({ trustDevice: true })

export const TwoFactorTotpForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor.form")
  const errorMessage = useErrorMessage()

  const { finishSignIn } = useAuthRedirect()

  const verifyTotp = useMutation({
    ...verifyTotpMutation,

    onSuccess: async () => {
      toast.success(t("success"))
      await finishSignIn()
    },
  })

  const form = useForm({
    defaultValues: { code: "", trustDevice: true },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      verifyTotp.mutate(value)
    },

    validators: { onChange: totpSchema },
  })

  return (
    <form
      className="flex flex-col gap-6"
      id="two-factor-form"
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
              <FieldLabel className="text-body-sm text-foreground" htmlFor="two-factor-code">
                {t("code")}
              </FieldLabel>
              <InputOTP
                aria-describedby="two-factor-code-error"
                aria-invalid={isInvalid}
                containerClassName="w-full"
                id="two-factor-code"
                maxLength={TWO_FACTOR_CODE_LENGTH}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={field.handleChange}
                value={field.state.value}
              >
                <InputOTPGroup className="w-full">
                  {createOtpSlotIndices(TWO_FACTOR_CODE_LENGTH).map((index) => (
                    <InputOTPSlot
                      className="h-12 flex-1 border-input text-lead tabular-nums transition-[border-color,box-shadow] duration-200 ease-exp data-[active=true]:border-ring data-[active=true]:ring-3 data-[active=true]:ring-ring/50"
                      index={index}
                      key={index}
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              {isInvalid && (
                <ValidationFieldError
                  id="two-factor-code-error"
                  message={fieldErrorMessage(field.state.meta.errors)}
                  namespace="auth.validations"
                  params={AUTH_VALIDATION_PARAMS}
                />
              )}
            </Field>
          )
        }}
      </form.Field>

      {verifyTotp.error && <AuthError message={errorMessage(verifyTotp.error)} />}

      <Button
        className={AUTH_FIELD_CLASSES.SUBMIT}
        data-testid="two-factor-form-submit-button"
        isPending={verifyTotp.isPending}
        type="submit"
      >
        {verifyTotp.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {t(verifyTotp.isPending ? "submitting" : "submit")}
      </Button>
    </form>
  )
}
