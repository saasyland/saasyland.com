import type { JSX, ReactNode } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { MoneyAmount } from "~/src/presentation/components/custom/billing/money-amount"

const REASON_WORD_SEPARATOR = "_"

const DISPUTE_STATUS_BADGES: Record<models.DisputeStatus, BadgeVariant> = {
  [POLAR.DISPUTE.STATUS.EARLY_WARNING]: "warning",
  [POLAR.DISPUTE.STATUS.LOST]: "destructive",
  [POLAR.DISPUTE.STATUS.NEEDS_RESPONSE]: "warning",
  [POLAR.DISPUTE.STATUS.PREVENTED]: "neutral",
  [POLAR.DISPUTE.STATUS.UNDER_REVIEW]: "warning",
  [POLAR.DISPUTE.STATUS.WON]: "accent",
}

export const OrderDispute = ({ dispute }: { readonly dispute: Order["dispute"] }): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const optional = ({
    shown,
    value,
  }: {
    readonly shown: (given: string) => string
    readonly value: Order["dispute"]["evidenceDueBy" | "reason"]
  }): string => {
    if (value) {
      return shown(value)
    }

    return t("pages.admin.orders.detail.none")
  }

  const values: Record<(typeof ORDER.DISPUTE_DETAILS)[number], ReactNode> = {
    amount: <MoneyAmount money={dispute.amount} />,
    evidenceDueBy: optional({ shown: (dueBy) => format.date({ value: dueBy }), value: dispute.evidenceDueBy }),
    openedAt: format.date({ value: dispute.openedAt }),
    reason: optional({ shown: (reason) => reason.replaceAll(REASON_WORD_SEPARATOR, " "), value: dispute.reason }),
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={DISPUTE_STATUS_BADGES[dispute.status]}>{t(`pages.admin.orders.detail.disputes.status.${dispute.status}`)}</Badge>
        <span className="font-mono text-spec break-all text-muted-foreground">{dispute.id}</span>
      </div>
      <dl className="divide-y divide-border text-sm">
        {ORDER.DISPUTE_DETAILS.map((detail) => (
          <DetailRow className="min-w-0 wrap-anywhere" key={detail} term={t(`pages.admin.orders.detail.disputes.fields.${detail}`)}>
            {values[detail]}
          </DetailRow>
        ))}
      </dl>
    </li>
  )
}
