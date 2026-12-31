import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { fieldErrorsOf, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { ORDER } from "~/src/modules/order/order.constants"
import { newRefund, refundTerms } from "~/src/modules/order/order.form"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"
import { useFormat } from "~/src/hooks/intl/use-format"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { RefundAmountField } from "~/src/presentation/components/custom/admin/payments/refund-amount-field"
import { RefundCommentField } from "~/src/presentation/components/custom/admin/payments/refund-comment-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ORDERS.ORDER)

interface RefundOrderFormProps extends Pick<Order["refundOrder"], "idempotencyKey"> {
  readonly refundable: Order["money"]
}

export const RefundOrderForm = ({ idempotencyKey, refundable }: RefundOrderFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const format = useFormat()
  const locale = getCurrentLocale()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { orderId } = route.useParams()
  const refundSchema = orderZodSchemas.refundTerms(refundable.amount)

  const refusals: Readonly<Record<string, string>> = {
    [ERROR_CODES.CONFLICT.code]: t("inProgress"),
    [ERROR_CODES.VALIDATION_ERROR.code]: t("refused"),
  }

  const refund = useMutation({
    ...refundOrderMutation,

    onError: (error) => {
      toast.error(refusals[error.message] ?? errorMessage(error))
    },

    onSuccess: async ({ amount }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ORDER.QUERY_KEYS.DETAIL }),
        queryClient.invalidateQueries({ queryKey: ORDER.QUERY_KEYS.POLAR_DETAIL }),
        queryClient.invalidateQueries({ queryKey: ORDER.QUERY_KEYS.LIST }),
      ])
      toast.success(t("success", { amount: format.currency(amount) }))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: newRefund({ locale, refundable }),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      refund.mutate({ ...refundTerms({ locale, refundForm: value, refundable }), idempotencyKey, orderId })
    },

    validators: {
      onChange: ({ value }) => fieldErrorsOf(refundSchema.safeParse(refundTerms({ locale, refundForm: value, refundable }))),
    },
  })

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("confirm")}
      description={t("description", { refundable: format.currency(refundable) })}
      form={form}
      isPending={refund.isPending}
      title={t("title")}
      variant="destructive"
    >
      <form.Field name="amount">{(field) => <RefundAmountField field={field} refundable={refundable} />}</form.Field>
      <form.Field name="reason">
        {(field) => (
          <OptionField field={field} label={t("reason")} options={POLAR.REFUND.REASONS.map((id) => ({ id, label: t(`reasons.${id}`) }))} />
        )}
      </form.Field>
      <form.Field name="comment">{(field) => <RefundCommentField field={field} />}</form.Field>
    </DialogForm>
  )
}
