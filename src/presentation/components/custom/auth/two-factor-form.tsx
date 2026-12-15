import { type JSX, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { TRUSTED_DEVICE } from "~/src/integrations/better-auth/auth.constants"
import { AUTH_VALIDATION_PARAMS, TWO_FACTOR_CODE_LENGTH } from "~/src/integrations/better-auth/auth.constraints"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { createOtpSlotIndices } from "~/src/modules/two-factor/two-factor.utils"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { AUTH_FIELD_CLASSES } from "~/src/data/auth"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "~/src/presentation/components/shadcn/input-otp"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const totpSchema = twoFactorZodSchemas.verifyTotp.required({ trustDevice: true })
const backupCodeSchema = twoFactorZodSchemas.verifyBackupCode.required({ trustDevice: true })

interface TrustDeviceFieldProps {
  readonly id: string
  readonly isSelected: boolean
  readonly onChange: (isSelected: boolean) => void
}

const TrustDeviceField = ({ id, isSelected, onChange }: TrustDeviceFieldProps): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor.form")

  return (
    <Field orientation="horizontal">
      <Checkbox aria-describedby={`${id}-hint`} aria-labelledby={`${id}-label`} isSelected={isSelected} onChange={onChange} />
      <FieldContent>
        <FieldTitle id={`${id}-label`}>{t("trustDevice", { days: TRUSTED_DEVICE.DAYS })}</FieldTitle>
        <FieldDescription className="text-pretty" id={`${id}-hint`}>
          {t("trustDeviceDescription")}
        </FieldDescription>
      </FieldContent>
    </Field>
  )
}

const TotpForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor.form")
  const errorMessage = useErrorMessage()

  const { finishSignIn } = useAuthRedirect()

  const [failure, setFailure] = useState<string>()

  const verifyTotp = useMutation({
    ...verifyTotpMutation,
    onError: (error) => {
      setFailure(errorMessage(error))
    },
    onMutate: () => {
      setFailure(undefined)
    },
    onSuccess: async () => {
      toast.success(t("success"))
      await finishSignIn()
    },
  })

  const form = useForm({
    defaultValues: { code: "", trustDevice: false },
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
      noValidate
      onSubmit={(event) => {
        void submitForm(event, form)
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

      <form.Field name="trustDevice">
        {(field) => <TrustDeviceField id="two-factor-trust-device" isSelected={field.state.value} onChange={field.handleChange} />}
      </form.Field>

      {failure !== undefined && <AuthError message={failure} />}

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

const BackupCodeForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor.form")
  const errorMessage = useErrorMessage()

  const { finishSignIn } = useAuthRedirect()

  const [failure, setFailure] = useState<string>()

  const verifyBackupCode = useMutation({
    ...verifyBackupCodeMutation,
    onError: (error) => {
      setFailure(errorMessage(error))
    },
    onMutate: () => {
      setFailure(undefined)
    },
    onSuccess: async () => {
      toast.success(t("success"))
      await finishSignIn()
    },
  })

  const form = useForm({
    defaultValues: { code: "", trustDevice: false },
    listeners: { onBlur: validateOnBlur },
    onSubmit: ({ value }) => {
      verifyBackupCode.mutate(value)
    },
    validators: { onChange: backupCodeSchema },
  })

  return (
    <form
      className="flex flex-col gap-6"
      id="two-factor-backup-form"
      noValidate
      onSubmit={(event) => {
        void submitForm(event, form)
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
                  namespace="auth.validations"
                  params={AUTH_VALIDATION_PARAMS}
                />
              )}
            </Field>
          )
        }}
      </form.Field>

      <form.Field name="trustDevice">
        {(field) => <TrustDeviceField id="two-factor-backup-trust-device" isSelected={field.state.value} onChange={field.handleChange} />}
      </form.Field>

      {failure !== undefined && <AuthError message={failure} />}

      <Button
        className={AUTH_FIELD_CLASSES.SUBMIT}
        data-testid="two-factor-backup-submit-button"
        isPending={verifyBackupCode.isPending}
        type="submit"
      >
        {verifyBackupCode.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {t(verifyBackupCode.isPending ? "submitting" : "submit")}
      </Button>
    </form>
  )
}

export const TwoFactorForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor")
  const [usesBackupCode, setUsesBackupCode] = useState(false)

  return (
    <>
      {usesBackupCode && <BackupCodeForm />}
      {!usesBackupCode && <TotpForm />}
      <Button
        className="h-auto min-h-11 w-full gap-2 bg-transparent py-2 text-body-sm text-balance whitespace-normal text-foreground transition-[background-color,border-color,color,translate] dark:border-border dark:bg-transparent dark:hover:bg-muted"
        onPress={() => {
          setUsesBackupCode(!usesBackupCode)
        }}
        variant="outline"
      >
        {t(usesBackupCode ? "form.useAuthenticator" : "form.useBackupCode")}
      </Button>
    </>
  )
}
