import type { JSX } from "react"

import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { POLAR_REFUND_REASON, POLAR_REFUND_REASONS } from "~/src/integrations/polar/polar.constants"

import type { RefundForm } from "~/src/modules/order/order.refund-form"

import { Field } from "~/src/presentation/components/shadcn/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

interface RefundReasonFieldProps {
  readonly field: {
    readonly state: { readonly value: RefundForm["reason"] }
    handleChange: (reason: RefundForm["reason"]) => void
  }
}

export const RefundReasonField = ({ field }: RefundReasonFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")

  return (
    <Field>
      <Select
        className="w-full"
        fieldLabel={t("reason")}
        onChange={(key) => {
          field.handleChange(zod.enum(POLAR_REFUND_REASON).parse(key))
        }}
        value={field.state.value}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {POLAR_REFUND_REASONS.map((reason) => (
            <SelectItem id={reason} key={reason}>
              {t(`reasons.${reason}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
