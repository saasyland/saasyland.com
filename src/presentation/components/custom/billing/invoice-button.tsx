import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { ORDER_INVOICE_POLL_ATTEMPTS, ORDER_INVOICE_POLL_MS, ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { currentOrderInvoiceQuery, type getCurrentOrderInvoice } from "~/src/modules/order/use-cases/get-current-order-invoice"
import { requestCurrentOrderInvoiceMutation } from "~/src/modules/order/use-cases/request-current-order-invoice"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

type InvoiceOrder = Pick<Order["currentOrder"], "id" | "invoiceNumber">

type CurrentInvoice = Awaited<ReturnType<typeof getCurrentOrderInvoice>>

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    globalThis.setTimeout(resolve, milliseconds)
  })

export const InvoiceButton = ({ order }: { readonly order: InvoiceOrder }): JSX.Element => {
  const t = useTranslations("pages.billing.orders")
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()

  const [isWaiting, setIsWaiting] = useState(false)

  const { isPending, mutateAsync } = useMutation(requestCurrentOrderInvoiceMutation)

  const readUntilIssued = async (attemptsLeft: number): Promise<CurrentInvoice> => {
    await pause(ORDER_INVOICE_POLL_MS)
    const invoice = await queryClient.query(currentOrderInvoiceQuery({ orderId: order.id }))

    return invoice.status === ORDER_INVOICE_STATUS.ISSUED || attemptsLeft === 1 ? invoice : readUntilIssued(attemptsLeft - 1)
  }

  const waitForInvoice = async (): Promise<void> => {
    setIsWaiting(true)
    const invoice = await readUntilIssued(ORDER_INVOICE_POLL_ATTEMPTS).finally(() => {
      setIsWaiting(false)
    })

    if (invoice.status !== ORDER_INVOICE_STATUS.ISSUED) {
      toast.info(t("invoiceGenerating"))
      return
    }

    globalThis.location.href = invoice.url
  }

  const open = async (): Promise<void> => {
    const invoice = await mutateAsync({ orderId: order.id })

    if (invoice.status === ORDER_INVOICE_STATUS.MISSING_DETAILS) {
      toast.info(t("invoiceNeedsDetails"))
      return
    }

    if (invoice.status === ORDER_INVOICE_STATUS.GENERATING) {
      await waitForInvoice()
      return
    }

    globalThis.location.href = invoice.url
  }

  const isBusy = isPending || isWaiting

  return (
    <Button
      aria-label={t("invoiceFor", { reference: order.invoiceNumber ?? order.id })}
      isDisabled={isBusy}
      onPress={() => {
        open().catch((error: unknown) => {
          toast.error(errorMessage(error))
        })
      }}
      size="sm"
      variant="outline"
    >
      {isBusy && <Spinner />}
      {t("invoice")}
    </Button>
  )
}
