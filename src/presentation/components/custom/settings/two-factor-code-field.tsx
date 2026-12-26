import { type ComponentProps, type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS, TWO_FACTOR_CODE_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { createOtpSlotIndices } from "~/src/modules/two-factor/two-factor.utils"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "~/src/presentation/components/shadcn/input-otp"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface TwoFactorCodeFieldProps extends Pick<ComponentProps<typeof InputOTP>, "autoFocus"> {
  readonly field: StringField & { readonly state: { readonly value: string } }
}

export const TwoFactorCodeField = ({ field, ...props }: TwoFactorCodeFieldProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")
  const codeId = useId()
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
        containerClassName="w-full"
        id={codeId}
        maxLength={TWO_FACTOR_CODE_LENGTH}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={field.handleChange}
        value={field.state.value}
        {...props}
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
}
