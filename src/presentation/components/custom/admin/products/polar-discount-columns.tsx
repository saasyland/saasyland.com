import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useFormatter, useTranslations } from "use-intl/react"

import {
  POLAR_DISCOUNT_STATUS,
  POLAR_DISCOUNT_STATUSES,
  POLAR_DISCOUNT_TYPE,
  type PolarDiscountStatus,
} from "~/src/integrations/polar/polar.constants"
import type { PolarDiscountCode } from "~/src/integrations/polar/polar.discounts"
import { ACTIONS_COLUMN_ID, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { PolarDiscountActions } from "~/src/presentation/components/custom/admin/products/polar-discount-actions"

import { POLAR_DISCOUNT_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/products"

const POLAR_DISCOUNT_STATUS_BADGES: Record<PolarDiscountStatus, BadgeVariant> = {
  [POLAR_DISCOUNT_STATUS.ACTIVE]: "accent",
  [POLAR_DISCOUNT_STATUS.EXPIRED]: "destructive",
  [POLAR_DISCOUNT_STATUS.SCHEDULED]: "neutral",
  [POLAR_DISCOUNT_STATUS.USED_UP]: "warning",
}

export const POLAR_DISCOUNT_GRID_ID = "polar-discounts"

const LIST_SEPARATOR = "; "

const PERCENT_PER_WHOLE = 100

const columnHelper = createColumnHelper<DataGridFeatures, PolarDiscountCode>()

export const usePolarDiscountColumns = (): DataGridColumn<PolarDiscountCode>[] => {
  const t = useTranslations("pages.admin.discounts.table")
  const format = useFormatter()

  return useMemo(() => {
    const amountText = ({ amount }: PolarDiscountCode): string => {
      if (amount.type === POLAR_DISCOUNT_TYPE.PERCENTAGE) {
        return format.number(amount.percent / PERCENT_PER_WHOLE, { style: "percent" })
      }

      return amount.amounts
        .map((money) => format.number(money.amount, { currency: money.currency, style: "currency" }))
        .join(LIST_SEPARATOR)
    }

    const durationText = ({ duration, months }: PolarDiscountCode): string =>
      typeof months === "number" ? t("durations.repeating", { count: months }) : t(`durations.${duration}`)

    const redemptionsText = ({ maxRedemptions, redemptions }: PolarDiscountCode): string => {
      if (typeof maxRedemptions === "number") {
        return t("redemptions.limited", { count: redemptions, max: maxRedemptions })
      }

      return t("redemptions.unlimited", { count: redemptions })
    }

    const endsAtText = ({ endsAt }: PolarDiscountCode): string => (endsAt ? t("endsAt", { date: new Date(endsAt) }) : t("noEnd"))

    return columnHelper.columns([
      columnHelper.accessor((discount) => `${discount.code} ${discount.name}`, {
        cell: ({ row: { original } }) => (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-mono text-sm font-medium text-foreground">{original.code}</span>
            <span className="truncate text-spec text-muted-foreground">{original.name}</span>
          </div>
        ),

        header: t("headers.code"),
        id: "code",
        meta: { export: ({ code }) => code, filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
        size: POLAR_DISCOUNT_COLUMN_SIZES.code,
        sortFn: "text",
      }),
      columnHelper.display({
        cell: ({ row }) => <span className="text-sm text-foreground tabular-nums">{amountText(row.original)}</span>,
        header: t("headers.amount"),
        id: "amount",
        meta: { export: amountText },
        size: POLAR_DISCOUNT_COLUMN_SIZES.amount,
      }),
      columnHelper.display({
        cell: ({ row }) => <span className="text-sm text-foreground tabular-nums">{durationText(row.original)}</span>,
        header: t("headers.duration"),
        id: "duration",
        meta: { export: durationText },
        size: POLAR_DISCOUNT_COLUMN_SIZES.duration,
      }),
      columnHelper.accessor("redemptions", {
        cell: ({ row }) => <span className="text-sm text-foreground tabular-nums">{redemptionsText(row.original)}</span>,
        header: t("headers.redemptions"),
        meta: { export: redemptionsText, filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
        size: POLAR_DISCOUNT_COLUMN_SIZES.redemptions,
        sortFn: "basic",
      }),
      columnHelper.display({
        cell: ({ row }) => <span className="text-sm text-foreground tabular-nums">{endsAtText(row.original)}</span>,
        header: t("headers.endsAt"),
        id: "endsAt",
        meta: { export: endsAtText },
        size: POLAR_DISCOUNT_COLUMN_SIZES.endsAt,
      }),
      columnHelper.accessor("status", {
        cell: ({ getValue }) => <Badge variant={POLAR_DISCOUNT_STATUS_BADGES[getValue()]}>{t(`statusLabels.${getValue()}`)}</Badge>,
        header: t("headers.status"),
        meta: {
          export: ({ status }) => t(`statusLabels.${status}`),

          filter: {
            kind: DATA_GRID_FILTER.MULTI_SELECT,
            options: POLAR_DISCOUNT_STATUSES.map((value) => ({ label: t(`statusLabels.${value}`), value })),
          },
        },
        size: POLAR_DISCOUNT_COLUMN_SIZES.status,
        sortFn: "text",
      }),
      columnHelper.display({ cell: ({ row }) => <PolarDiscountActions discount={row.original} />, id: ACTIONS_COLUMN_ID }),
    ])
  }, [format, t])
}
