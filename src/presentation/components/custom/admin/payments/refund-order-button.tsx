import { type JSX, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Undo2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { RefundOrderForm } from "~/src/presentation/components/custom/admin/payments/refund-order-form"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ORDERS.ORDER)

export const RefundOrderButton = (): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.orders.detail.refund")
  const [idempotencyKey, setIdempotencyKey] = useState("")

  const { orderId } = route.useParams()

  const { polar } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  if (polar.outcome === READ_OUTCOME.READY && polar.refundable.amount > 0) {
    return (
      <DialogTrigger
        onOpenChange={() => {
          setIdempotencyKey(crypto.randomUUID())
        }}
      >
        <Button className="h-9 gap-2" size="sm" variant="outline">
          <Undo2 aria-hidden className="size-4" />
          {t("open")}
        </Button>
        <Dialog className="sm:max-w-lg">
          <RefundOrderForm idempotencyKey={idempotencyKey} refundable={polar.refundable} />
        </Dialog>
      </DialogTrigger>
    )
  }
}
