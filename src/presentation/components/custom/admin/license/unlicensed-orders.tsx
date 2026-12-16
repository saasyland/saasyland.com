import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { CircleCheck, ExternalLink } from "lucide-react"
import { Link } from "react-aria-components"
import { useFormatter, useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"

import { usePermits } from "~/src/hooks/use-permissions"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"
import { UnlicensedOrderActions } from "~/src/presentation/components/custom/admin/license/assign-order-dialog"

const ASSIGN_PERMISSION: Permission = { license: ["assign"], user: ["list"] }

const NoUnlicensedOrders = (): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleCheck />
        </EmptyMedia>
        <EmptyTitle>{t("empty")}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  )
}

export const UnlicensedOrders = (): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders")
  const tDates = useTranslations("auth.dates")
  const format = useFormatter()
  const permits = usePermits()

  const { rows } = useSuspenseQuery(unlicensedOrdersQuery).data

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {rows.length === 0 && <NoUnlicensedOrders />}
        <ul aria-label={t("title")} className={DASHBOARD_LIST_CLASS}>
          {rows.map((order) => (
            <li className="items-center" key={order.id}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Link
                  aria-label={t("openInPolar", { order: order.id })}
                  className="inline-flex max-w-full items-center gap-1.5 self-start rounded-sm font-mono text-spec text-foreground underline-offset-4 outline-none hover:underline data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
                  href={order.polarUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  <span className="truncate">{order.id}</span>
                  <ExternalLink aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                </Link>
                <span className="flex min-w-0 flex-wrap gap-x-1.5 text-spec text-muted-foreground">
                  <span className="truncate font-mono">{order.customerId}</span>
                  <span aria-hidden>·</span>
                  <span>{tDates("dateTime", { value: order.placedAt })}</span>
                </span>
              </div>
              <span className="shrink-0 text-body-sm font-medium text-foreground tabular-nums">
                {format.number(order.amount, { currency: order.currency, style: "currency" })}
              </span>
              {permits(ASSIGN_PERMISSION) && <UnlicensedOrderActions row={order} />}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
