import { type JSX, useId, useState } from "react"

import { type NumberFormatOptions, NumberFormatter, NumberParser } from "@internationalized/number"
import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Undo2 } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useLocale, useTranslations } from "use-intl/react"
import * as zod from "zod"

import { POLAR_REFUND_REASON, POLAR_REFUND_REASONS } from "~/src/integrations/polar/polar.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { ORDER_QUERY_KEYS, ORDER_REFUND_COMMENT_MAX_LENGTH, ORDER_REFUND_VALIDATION, POLAR_READ } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

type RefundReason = (typeof POLAR_REFUND_REASON)[keyof typeof POLAR_REFUND_REASON]

interface RefundForm {
  amount: string
  comment: string
  reason: RefundReason
}

interface RefundTarget {
  readonly orderId: string
  readonly refundable: Order["money"]
}

const amountFormat = (currency: string): NumberFormatOptions => ({ currency, style: "currency" })

const newRefund = ({ locale, refundable }: { readonly locale: string; readonly refundable: Order["money"] }): RefundForm => ({
  amount: new NumberFormatter(locale, amountFormat(refundable.currency)).format(refundable.amount),
  comment: "",
  reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST,
})

interface RefundRequest {
  readonly currency: string
  readonly idempotencyKey: string
  readonly locale: string
  readonly orderId: string
}

const refundTerms = ({
  refundForm: { amount, comment, reason },
  refundRequest: { currency, idempotencyKey, locale, orderId },
}: {
  readonly refundForm: RefundForm
  readonly refundRequest: RefundRequest
}): Order["refundOrder"] => ({
  amount: new NumberParser(locale, amountFormat(currency)).parse(amount),
  ...(comment.trim() !== "" && { comment }),
  idempotencyKey,
  orderId,
  reason,
})

const REFUND_ERROR_MESSAGES: Readonly<Record<string, "inProgress" | "refused">> = {
  [ERROR_CODES.CONFLICT]: "inProgress",
  [ERROR_CODES.VALIDATION]: "refused",
}

const refundErrors = ({
  refundRequest,
  refundable,
  value,
}: {
  readonly refundRequest: RefundRequest
  readonly refundable: Order["money"]
  readonly value: RefundForm
}): Record<string, string> => {
  const terms = refundTerms({ refundForm: value, refundRequest })
  const issues = orderZodSchemas.refundOrder.safeParse(terms).error?.issues ?? []
  const errors = Object.fromEntries(issues.map(({ message, path: [field] }) => [String(field), message]))

  if (errors["amount"] === undefined && terms.amount > refundable.amount) {
    return { ...errors, amount: ORDER_REFUND_VALIDATION.AMOUNT_RANGE }
  }

  return errors
}

interface FieldMeta {
  readonly state: { readonly meta: { readonly errors: readonly unknown[]; readonly isBlurred: boolean; readonly isValid: boolean } }
}

const FieldMessage = ({
  field,
  id,
  refundable,
}: {
  readonly field: FieldMeta
  readonly id: string
  readonly refundable: Order["money"]
}): JSX.Element | undefined => {
  const format = useFormatter()

  if (!isFieldInvalid(field)) {
    return
  }

  return (
    <ValidationFieldError
      id={`${id}-error`}
      message={fieldErrorMessage(field.state.meta.errors)}
      namespace="pages.admin.orders.detail.refund.validations"
      params={{
        amountRange: { max: format.number(refundable.amount, { currency: refundable.currency, style: "currency" }) },
        commentTooLong: { max: ORDER_REFUND_COMMENT_MAX_LENGTH },
      }}
    />
  )
}

interface AmountFieldProps {
  readonly field: FieldMeta & {
    readonly name: string
    readonly state: { readonly value: string }
    handleBlur: () => void
    handleChange: (value: string) => void
  }
  readonly id: string
  readonly refundable: Order["money"]
}

const AmountField = ({ field, id, refundable }: AmountFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")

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
      <FieldMessage field={field} id={id} refundable={refundable} />
    </Field>
  )
}

const ReasonField = ({
  onChange,
  value,
}: {
  readonly onChange: (reason: RefundReason) => void
  readonly value: RefundReason
}): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")

  return (
    <Field>
      <Select
        className="w-full"
        fieldLabel={t("reason")}
        onChange={(key) => {
          onChange(zod.enum(POLAR_REFUND_REASON).parse(key))
        }}
        value={value}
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

const RefundOrderForm = ({
  idempotencyKey,
  onRefunded,
  orderId,
  refundable,
}: RefundTarget & { readonly idempotencyKey: string; readonly onRefunded: () => void }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const format = useFormatter()
  const locale = useLocale()
  const id = useId()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const refundRequest = { currency: refundable.currency, idempotencyKey, locale, orderId }

  const refund = useMutation({
    ...refundOrderMutation,

    onError: (error) => {
      const refusal = REFUND_ERROR_MESSAGES[error.message]
      toast.error(refusal === undefined ? errorMessage(error) : t(refusal))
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
      refund.mutate(refundTerms({ refundForm: value, refundRequest }))
    },

    validators: { onChange: ({ value }) => ({ fields: refundErrors({ refundRequest, refundable, value }) }) },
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
        <form.Field name="amount">{(field) => <AmountField field={field} id={`${id}-amount`} refundable={refundable} />}</form.Field>
        <form.Field name="reason">{(field) => <ReasonField onChange={field.handleChange} value={field.state.value} />}</form.Field>
        <form.Field name="comment">
          {(field) => (
            <Field data-invalid={isFieldInvalid(field)}>
              <FieldLabel htmlFor={`${id}-comment`}>{t("comment")}</FieldLabel>
              <Textarea
                aria-describedby={`${id}-comment-hint ${id}-comment-error`}
                aria-invalid={isFieldInvalid(field)}
                id={`${id}-comment`}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) => {
                  field.handleChange(event.target.value)
                }}
                value={field.state.value}
              />
              <FieldDescription id={`${id}-comment-hint`}>{t("commentHint")}</FieldDescription>
              <FieldMessage field={field} id={`${id}-comment`} refundable={refundable} />
            </Field>
          )}
        </form.Field>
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

export const RefundOrderButton = ({ orderId, refundable }: RefundTarget): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const [isOpen, setIsOpen] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState("")

  return (
    <>
      <Button
        className="h-9 gap-2"
        onPress={() => {
          setIdempotencyKey(crypto.randomUUID())
          setIsOpen(true)
        }}
        size="sm"
        variant="outline"
      >
        <Undo2 aria-hidden className="size-4" />
        {t("open")}
      </Button>
      <Dialog className="sm:max-w-lg" isOpen={isOpen} onOpenChange={setIsOpen}>
        <RefundOrderForm
          idempotencyKey={idempotencyKey}
          onRefunded={() => {
            setIsOpen(false)
          }}
          orderId={orderId}
          refundable={refundable}
        />
      </Dialog>
    </>
  )
}

export const OrderRefund = ({ orderId }: { readonly orderId: string }): JSX.Element | undefined => {
  const { polar } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  if (polar.read !== POLAR_READ.AVAILABLE || polar.refundable.amount <= 0) {
    return
  }

  return <RefundOrderButton orderId={orderId} refundable={polar.refundable} />
}
