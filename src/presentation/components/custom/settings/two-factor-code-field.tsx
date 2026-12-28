import { type ComponentProps, type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { createOtpSlotIndices } from "~/src/modules/two-factor/two-factor.utils"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "~/src/presentation/components/shadcn/input-otp"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface TwoFactorCodeFieldProps extends Pick<ComponentProps<typeof InputOTP>, "autoFocus"> {
  readonly field: Form["choiceField"] & Form["stringField"]
}

export const TwoFactorCodeField = ({ field, ...props }: TwoFactorCodeFieldProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")
  const codeId = useId()
  const isInvalid = isFieldInvalid(field)

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel className="font-normal text-pretty" htmlFor={codeId}>
        {t("code", { length: AUTH.LIMITS.twoFactorCodeLength })}
      </FieldLabel>
      <InputOTP
        aria-describedby={`${codeId}-error`}
        aria-invalid={isInvalid}
        autoComplete="one-time-code"
        containerClassName="w-full"
        id={codeId}
        maxLength={AUTH.LIMITS.twoFactorCodeLength}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={field.handleChange}
        value={field.state.value}
        {...props}
      >
        <InputOTPGroup className="w-full">
          {createOtpSlotIndices(AUTH.LIMITS.twoFactorCodeLength).map((index) => (
            <InputOTPSlot className="h-10 flex-1 text-base tabular-nums" index={index} key={index} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {isInvalid && (
        <ValidationFieldError
          id={`${codeId}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace={NAMESPACES.AUTH.VALIDATIONS}
          values={AUTH.LIMITS}
        />
      )}
    </Field>
  )
}
