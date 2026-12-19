import { type JSX, Suspense } from "react"

import { noop, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, linkOptions } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { usePermits } from "~/src/hooks/use-permissions"

import { recordHead, rethrowAsNotFound } from "~/src/lib/not-found"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"

import { AdminOrderPending } from "~/src/presentation/components/custom/admin/payments/admin-order-pending"
import { OrderAccount } from "~/src/presentation/components/custom/admin/payments/order-account"
import { OrderDisputes } from "~/src/presentation/components/custom/admin/payments/order-disputes"
import { OrderDisputesPending } from "~/src/presentation/components/custom/admin/payments/order-disputes-pending"
import { OrderPolar } from "~/src/presentation/components/custom/admin/payments/order-polar"
import { OrderPolarPending } from "~/src/presentation/components/custom/admin/payments/order-polar-pending"
import { OrderStatusBadge } from "~/src/presentation/components/custom/admin/payments/order-status-badge"
import { OrderSummary } from "~/src/presentation/components/custom/admin/payments/order-summary"
import { RefundOrderButton } from "~/src/presentation/components/custom/admin/payments/refund-order-button"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const REFUND_PERMISSION: Permission = { order: ["refund"] }

const OrderPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail")
  const { orderId } = Route.useParams()

  const permits = usePermits()

  const { order, polarUrl } = useSuspenseQuery(getOrderQuery({ orderId })).data

  return (
    <div className="flex w-full animate-in flex-col gap-6 pb-6 duration-500 fade-in-50">
      <PageHeader
        actions={
          <>
            {permits(REFUND_PERMISSION) && (
              <Suspense>
                <RefundOrderButton orderId={order.id} />
              </Suspense>
            )}
            <AnchorButton className="h-9 gap-2" href={polarUrl} rel="noreferrer" size="sm" target="_blank" variant="outline">
              <ExternalLink aria-hidden className="size-4" />
              {t("openInPolar")}
            </AnchorButton>
          </>
        }
        back={{ label: t("back"), link: linkOptions({ to: ROUTES.ADMIN.ORDERS }) }}
        title={order.description}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-spec break-all text-muted-foreground">{order.id}</span>
          <OrderStatusBadge status={order.status} />
        </div>
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderSummary />
          <OrderAccount />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Suspense
            fallback={
              <>
                <OrderPolarPending />
                <OrderDisputesPending />
              </>
            }
          >
            <OrderPolar />
            <OrderDisputes />
          </Suspense>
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
    void context.queryClient.query(orderPolarQuery({ orderId: params.orderId })).catch(noop)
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
