import type { JSX, ReactNode } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { POLAR_DISPUTE_STATUS } from "~/src/integrations/polar/polar.constants"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

export const ORDER_DISPUTE_DETAILS = ["amount", "openedAt", "reason", "evidenceDueBy"] as const

type DisputeDetail = (typeof ORDER_DISPUTE_DETAILS)[number]

const REASON_WORD_SEPARATOR = "_"

const DISPUTE_STATUS_BADGES: Record<models.DisputeStatus, BadgeVariant> = {
  [POLAR_DISPUTE_STATUS.EARLY_WARNING]: "warning",
  [POLAR_DISPUTE_STATUS.LOST]: "destructive",
  [POLAR_DISPUTE_STATUS.NEEDS_RESPONSE]: "warning",
  [POLAR_DISPUTE_STATUS.PREVENTED]: "neutral",
  [POLAR_DISPUTE_STATUS.UNDER_REVIEW]: "warning",
  [POLAR_DISPUTE_STATUS.WON]: "accent",
}

const DisputesUnavailable = (): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.disputes.unavailable")

  return (
    <output className="block rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm">
      <span className="block font-medium text-foreground">{t("title")}</span>
      <span className="mt-1 block text-muted-foreground">{t("description")}</span>
    </output>
  )
}

const OrderDispute = ({ dispute }: { readonly dispute: Order["dispute"] }): JSX.Element => {
  const t = useTranslations()

  const optional = ({ shown, value }: { readonly shown: (given: string) => string; readonly value: string | null }): string => {
    if (value === null) {
      return t("pages.admin.orders.detail.none")
    }

    return shown(value)
  }

  const values: Record<DisputeDetail, ReactNode> = {
    amount: <MoneyAmount money={dispute.amount} />,
    evidenceDueBy: optional({ shown: (dueBy) => t("auth.dates.dateTime", { value: new Date(dueBy) }), value: dispute.evidenceDueBy }),
    openedAt: t("auth.dates.dateTime", { value: dispute.openedAt }),
    reason: optional({ shown: (reason) => reason.replaceAll(REASON_WORD_SEPARATOR, " "), value: dispute.reason }),
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={DISPUTE_STATUS_BADGES[dispute.status]}>{t(`pages.admin.orders.detail.disputes.status.${dispute.status}`)}</Badge>
        <span className="font-mono text-spec break-all text-muted-foreground">{dispute.id}</span>
      </div>
      <dl className="divide-y divide-border text-sm">
        {ORDER_DISPUTE_DETAILS.map((detail) => (
          <div className="flex items-center justify-between gap-4 py-2.5" key={detail}>
            <dt className="text-muted-foreground">{t(`pages.admin.orders.detail.disputes.fields.${detail}`)}</dt>
            <dd className="min-w-0 text-right wrap-anywhere text-foreground">{values[detail]}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

const DisputeList = ({ disputes }: { readonly disputes: readonly Order["dispute"][] }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.disputes")

  if (disputes.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("none")}</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-border">
        {disputes.map((dispute) => (
          <OrderDispute dispute={dispute} key={dispute.id} />
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{t("licence")}</p>
    </div>
  )
}

export const OrderDisputes = ({ orderId }: { readonly orderId: string }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.disputes")

  const { disputes } = useSuspenseQuery(orderPolarQuery({ orderId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {disputes.read === POLAR_READ.UNAVAILABLE && <DisputesUnavailable />}
        {disputes.read === POLAR_READ.AVAILABLE && <DisputeList disputes={disputes.disputes} />}
      </CardContent>
    </Card>
  )
}
