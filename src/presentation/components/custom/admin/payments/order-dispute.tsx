import type { JSX, ReactNode } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useTranslations } from "use-intl/react"

import { POLAR_DISPUTE_STATUS } from "~/src/integrations/polar/polar.constants"

import { ORDER_DISPUTE_DETAILS } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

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

export const OrderDispute = ({ dispute }: { readonly dispute: Order["dispute"] }): JSX.Element => {
  const t = useTranslations()

  const optional = ({ shown, value }: { readonly shown: (given: string) => string; readonly value: string | null }): string => {
    if (value === null) {
      return t("pages.admin.orders.detail.none")
    }

    return shown(value)
  }

  const values: Record<DisputeDetail, ReactNode> = {
    amount: <MoneyAmount money={dispute.amount} />,
    evidenceDueBy: optional({ shown: (dueBy) => t("dates.dateTime", { value: new Date(dueBy) }), value: dispute.evidenceDueBy }),
    openedAt: t("dates.dateTime", { value: dispute.openedAt }),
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
          <DetailRow className="min-w-0 wrap-anywhere" key={detail} term={t(`pages.admin.orders.detail.disputes.fields.${detail}`)}>
            {values[detail]}
          </DetailRow>
        ))}
      </dl>
    </li>
  )
}
