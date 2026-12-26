import { type JSX, useId } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { ORDER_REFUND_VALIDATION } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface RefundAmountFieldProps {
  readonly field: StringField
  readonly refundable: Order["money"]
}

export const RefundAmountField = ({ field, refundable }: RefundAmountFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const format = useFormatter()
  const id = useId()

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel htmlFor={id}>{t("amount")}</FieldLabel>
      <Input
        aria-describedby={`${id}-hint ${id}-error`}
        aria-invalid={isFieldInvalid(field)}
        id={id}
        inputMode="decimal"
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        spellCheck={false}
        value={field.state.value}
      />
      <FieldDescription id={`${id}-hint`}>{t("amountHint", { currency: refundable.currency })}</FieldDescription>
      {isFieldInvalid(field) && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="pages.admin.orders.detail.refund.validations"
          params={{
            [ORDER_REFUND_VALIDATION.AMOUNT_RANGE]: {
              max: format.number(refundable.amount, { currency: refundable.currency, style: "currency" }),
            },
          }}
        />
      )}
    </Field>
  )
}
