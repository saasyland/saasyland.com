import { type JSX, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Undo2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import type { Order } from "~/src/modules/order/order.types"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog } from "~/src/presentation/components/shadcn/dialog"

import { RefundOrderForm } from "~/src/presentation/components/custom/admin/payments/refund-order-form"

export const RefundOrderButton = ({ orderId }: { readonly orderId: Order["select"]["id"] }): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const { polar } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  const [isOpen, setIsOpen] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState("")

  if (polar.outcome !== READ_OUTCOME.READY || polar.refundable.amount <= 0) {
    return
  }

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
          refundable={polar.refundable}
        />
      </Dialog>
    </>
  )
}
