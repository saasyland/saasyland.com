import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useFormatter, useLocale, useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { ORDER_QUERY_KEYS } from "~/src/modules/order/order.constants"
import { newRefund, refundErrors, refundTerms } from "~/src/modules/order/order.refund-form"
import type { Order } from "~/src/modules/order/order.types"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { RefundAmountField } from "~/src/presentation/components/custom/admin/payments/refund-amount-field"
import { RefundCommentField } from "~/src/presentation/components/custom/admin/payments/refund-comment-field"
import { RefundReasonField } from "~/src/presentation/components/custom/admin/payments/refund-reason-field"

interface RefundOrderFormProps {
  readonly idempotencyKey: string
  readonly onRefunded: () => void
  readonly orderId: Order["select"]["id"]
  readonly refundable: Order["money"]
}

export const RefundOrderForm = ({ idempotencyKey, onRefunded, orderId, refundable }: RefundOrderFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const format = useFormatter()
  const locale = useLocale()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const refusals: Readonly<Record<string, string>> = {
    [ERROR_CODES.CONFLICT]: t("inProgress"),
    [ERROR_CODES.VALIDATION]: t("refused"),
  }

  const refund = useMutation({
    ...refundOrderMutation,

    onError: (error) => {
      toast.error(refusals[error.message] ?? errorMessage(error))
    },

    onSuccess: async ({ amount }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.DETAIL }),
        queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.POLAR_DETAIL }),
        queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.LIST }),
      ])
      toast.success(t("success", { amount: format.number(amount.amount, { currency: amount.currency, style: "currency" }) }))
      onRefunded()
    },
  })

  const form = useForm({
    defaultValues: newRefund({ locale, refundable }),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      refund.mutate({
        ...refundTerms({ locale, refundForm: value, refundable }),
        idempotencyKey,
        orderId,
      })
    },

    validators: { onChange: ({ value }) => ({ fields: refundErrors({ locale, refundForm: value, refundable }) }) },
  })

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>
          {t("description", { refundable: format.number(refundable.amount, { currency: refundable.currency, style: "currency" }) })}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <form.Field name="amount">{(field) => <RefundAmountField field={field} refundable={refundable} />}</form.Field>
        <form.Field name="reason">{(field) => <RefundReasonField field={field} />}</form.Field>
        <form.Field name="comment">{(field) => <RefundCommentField field={field} />}</form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={refund.isPending} type="submit" variant="destructive">
          {t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
