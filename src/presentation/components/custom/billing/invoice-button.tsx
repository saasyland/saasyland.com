import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { ORDER_INVOICE_POLL_ATTEMPTS, ORDER_INVOICE_POLL_MS, ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { currentOrderInvoiceQuery, type getCurrentOrderInvoice } from "~/src/modules/order/use-cases/get-current-order-invoice"
import { requestCurrentOrderInvoiceMutation } from "~/src/modules/order/use-cases/request-current-order-invoice"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { wait } from "~/src/lib/duration"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

type InvoiceOrder = Pick<Order["currentOrder"], "id" | "invoiceNumber">

type CurrentInvoice = Awaited<ReturnType<typeof getCurrentOrderInvoice>>

export const InvoiceButton = ({ order }: { readonly order: InvoiceOrder }): JSX.Element => {
  const t = useTranslations("pages.billing.orders")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()

  const readUntilIssued = async (attemptsLeft: number): Promise<CurrentInvoice> => {
    await wait(ORDER_INVOICE_POLL_MS)
    const invoice = await queryClient.query(currentOrderInvoiceQuery({ orderId: order.id }))

    return invoice.status === ORDER_INVOICE_STATUS.ISSUED || attemptsLeft === 1 ? invoice : readUntilIssued(attemptsLeft - 1)
  }

  const { isPending, mutate } = useMutation({
    ...requestCurrentOrderInvoiceMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (requested) => {
      if (requested.status === ORDER_INVOICE_STATUS.MISSING_DETAILS) {
        toast.info(t("invoiceNeedsDetails"))

        return
      }

      const invoice = requested.status === ORDER_INVOICE_STATUS.GENERATING ? await readUntilIssued(ORDER_INVOICE_POLL_ATTEMPTS) : requested
      if (invoice.status !== ORDER_INVOICE_STATUS.ISSUED) {
        toast.info(t("invoiceGenerating"))

        return
      }

      globalThis.location.href = invoice.url
    },
  })

  return (
    <Button
      aria-label={t("invoiceFor", { reference: order.invoiceNumber ?? order.id })}
      isDisabled={isPending}
      onPress={() => {
        mutate({ orderId: order.id })
      }}
      size="sm"
      variant="outline"
    >
      {isPending && <Spinner />}
      {t("invoice")}
    </Button>
  )
}
