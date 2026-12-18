import { type JSX, useId, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS, TWO_FACTOR_CODE_LENGTH } from "~/src/integrations/better-auth/auth.constraints"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { createOtpSlotIndices, extractTotpSecret } from "~/src/modules/two-factor/two-factor.utils"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "~/src/presentation/components/shadcn/input-otp"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { TwoFactorQrCode } from "~/src/presentation/components/custom/settings/two-factor-qr-code"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const codeSchema = twoFactorZodSchemas.verifyTotp.pick({ code: true })

const SCAN_STEP = 1

const CODE_STEP = 2

const KEY_BLOCK = /(?<block>.{4})(?!$)/gu

const keyBlocks = (key: string): string => key.replaceAll(KEY_BLOCK, "$<block> ")

const StepNumber = ({ number }: { readonly number: number }): JSX.Element => (
  <span
    aria-hidden
    className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-label text-muted-foreground tabular-nums"
  >
    {number}
  </span>
)

interface TwoFactorVerifyStepProps {
  readonly announcesEnabled: boolean
  readonly onVerified: () => void
  readonly totpUri: string
}

export const TwoFactorVerifyStep = ({ announcesEnabled, onVerified, totpUri }: TwoFactorVerifyStepProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")
  const codeId = useId()
  const keyId = useId()

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const [failure, setFailure] = useState<string>()

  const verifyTotp = useMutation({
    ...verifyTotpMutation,

    onError: (error) => {
      setFailure(errorMessage(error))
    },

    onMutate: () => {
      setFailure(undefined)
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL }),
  })

  const form = useForm({
    defaultValues: { code: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      verifyTotp.mutate(value, {
        onSuccess: () => {
          if (announcesEnabled) {
            toast.success(t("enabled"))
          }

          onVerified()
        },
      })
    },

    validators: { onChange: codeSchema },
  })

  const setupKey = extractTotpSecret(totpUri)

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <ol className="flex flex-col gap-6">
        <li className="flex gap-3">
          <StepNumber number={SCAN_STEP} />
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-sm text-pretty text-foreground">{t("scan")}</p>
            <TwoFactorQrCode label={t("qrCode")} value={totpUri} />
            <div className="flex flex-col gap-1.5">
              <p className="text-sm text-muted-foreground" id={keyId}>
                {t("manualKey")}
              </p>
              <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
                <code
                  aria-labelledby={keyId}
                  className="min-w-0 flex-1 py-1 font-mono text-sm leading-relaxed tracking-wide text-foreground"
                >
                  {keyBlocks(setupKey)}
                </code>
                <CopyButton copiedLabel={t("keyCopied")} copyLabel={t("copyKey")} value={setupKey} />
              </div>
            </div>
          </div>
        </li>
        <li className="flex gap-3">
          <StepNumber number={CODE_STEP} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <form.Field name="code">
              {(field) => {
                const isInvalid = isFieldInvalid(field)

                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel className="font-normal text-pretty" htmlFor={codeId}>
                      {t("code", { length: TWO_FACTOR_CODE_LENGTH })}
                    </FieldLabel>
                    <InputOTP
                      aria-describedby={`${codeId}-error`}
                      aria-invalid={isInvalid}
                      autoComplete="one-time-code"
                      autoFocus
                      containerClassName="w-full"
                      id={codeId}
                      maxLength={TWO_FACTOR_CODE_LENGTH}
                      name={field.name}
                      onBlur={field.handleBlur}
                      onChange={field.handleChange}
                      value={field.state.value}
                    >
                      <InputOTPGroup className="w-full">
                        {createOtpSlotIndices(TWO_FACTOR_CODE_LENGTH).map((index) => (
                          <InputOTPSlot className="h-10 flex-1 text-base tabular-nums" index={index} key={index} />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                    {isInvalid && (
                      <ValidationFieldError
                        id={`${codeId}-error`}
                        message={fieldErrorMessage(field.state.meta.errors)}
                        namespace="auth.validations"
                        params={AUTH_VALIDATION_PARAMS}
                      />
                    )}
                  </Field>
                )
              }}
            </form.Field>
            {failure !== undefined && <AuthError message={failure} />}
            <Button className="h-10 w-full" isPending={verifyTotp.isPending} type="submit">
              {t("verify")}
            </Button>
          </div>
        </li>
      </ol>
    </form>
  )
}
