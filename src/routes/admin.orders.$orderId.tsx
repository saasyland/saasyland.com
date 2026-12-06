import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"

import { usePermits } from "~/src/hooks/use-permissions"

import { recordHead, rethrowAsNotFound } from "~/src/lib/not-found"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"

import { AdminPageHeader } from "~/src/presentation/components/custom/admin/admin-page-header"
import { AdminOrderPending } from "~/src/presentation/components/custom/admin/payments-pending"
import { OrderDisputes } from "~/src/presentation/components/custom/admin/payments/order-disputes"
import { OrderPolar } from "~/src/presentation/components/custom/admin/payments/order-polar"
import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { OrderAccount, OrderSummary } from "~/src/presentation/components/custom/admin/payments/order-summary"
import { RefundOrderButton } from "~/src/presentation/components/custom/admin/payments/refund-order-dialog"

import { ROUTES } from "~/src/routes"

const REFUND_PERMISSION: Permission = { order: ["refund"] }

const OrderPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail")
  const { orderId } = Route.useParams()

  const permits = usePermits()

  const { disputes, order, polar, polarUrl } = useSuspenseQuery(getOrderQuery({ orderId })).data

  return (
    <div className="flex w-full animate-in flex-col gap-6 pb-6 duration-500 fade-in-50">
      <AdminPageHeader
        actions={
          <>
            {permits(REFUND_PERMISSION) && polar.read === POLAR_READ.AVAILABLE && polar.refundable.amount > 0 && (
              <RefundOrderButton orderId={order.id} refundable={polar.refundable} />
            )}
            <AnchorButton className="h-9 gap-2" href={polarUrl} rel="noreferrer" size="sm" target="_blank" variant="outline">
              <ExternalLink aria-hidden className="size-4" />
              {t("openInPolar")}
            </AnchorButton>
          </>
        }
        back={{ label: t("back"), to: ROUTES.ADMIN.ORDERS }}
        title={order.description}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-spec break-all text-muted-foreground">{order.id}</span>
          <OrderStatusBadge status={order.status} />
        </div>
      </AdminPageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderSummary order={order} />
          <OrderAccount order={order} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <OrderPolar polar={polar} />
          <OrderDisputes disputes={disputes} />
        </div>
      </div>
    </div>
  )
}

const NAMESPACES = ["pages.admin.orders", "countries"] as const

const PERMISSION: Permission = { order: ["read"] }

export const Route = createFileRoute("/admin/orders/$orderId")({
  beforeLoad: requirePermission(PERMISSION),
  component: OrderPage,
  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    const [{ order }] = await Promise.all([
      context.queryClient.query(getOrderQuery({ orderId: params.orderId })).catch(rethrowAsNotFound),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
    ])
    return { locale, pathname: `${ROUTES.ADMIN.ORDERS}/${order.id}`, title: order.description }
  },
  head: recordHead(ROUTES.ADMIN.ORDERS),
  pendingComponent: AdminOrderPending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
