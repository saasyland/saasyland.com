import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { ORDER_REFUND_COMMENT_MAX_LENGTH, ORDER_REFUND_VALIDATION } from "~/src/modules/order/order.constants"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

export const RefundCommentField = ({ field }: { readonly field: StringField }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const id = useId()

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel htmlFor={id}>{t("comment")}</FieldLabel>
      <Textarea
        aria-describedby={`${id}-hint ${id}-error`}
        aria-invalid={isFieldInvalid(field)}
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        value={field.state.value}
      />
      <FieldDescription id={`${id}-hint`}>{t("commentHint")}</FieldDescription>
      {isFieldInvalid(field) && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="pages.admin.orders.detail.refund.validations"
          params={{ [ORDER_REFUND_VALIDATION.COMMENT_TOO_LONG]: { max: ORDER_REFUND_COMMENT_MAX_LENGTH } }}
        />
      )}
    </Field>
  )
}
