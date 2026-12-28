import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { PolarDiscountActions } from "~/src/presentation/components/custom/admin/products/polar-discount-actions"

import { POLAR_DISCOUNT_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/products"

const POLAR_DISCOUNT_STATUS_BADGES: Record<Polar["discountStatus"], BadgeVariant> = {
  [POLAR.DISCOUNT.STATUS.ACTIVE]: "accent",
  [POLAR.DISCOUNT.STATUS.EXPIRED]: "destructive",
  [POLAR.DISCOUNT.STATUS.SCHEDULED]: "neutral",
  [POLAR.DISCOUNT.STATUS.USED_UP]: "warning",
}

export const POLAR_DISCOUNT_GRID_ID = "polar-discounts"

const LIST_SEPARATOR = "; "

const PERCENT_PER_WHOLE = 100

const columnHelper = createColumnHelper<Table["features"], Polar["discountCode"]>()

export const usePolarDiscountColumns = (): Table<Polar["discountCode"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.discounts.table")
  const format = useFormat()

  return useMemo(() => {
    const amountText = ({ amount }: Polar["discountCode"]): string => {
      if (amount.type === POLAR.DISCOUNT.TYPE.PERCENTAGE) {
        return format.number(amount.percent / PERCENT_PER_WHOLE, I18N.FORMATS.number.percent)
      }

      return amount.amounts.map((money) => format.currency(money)).join(LIST_SEPARATOR)
    }

    const durationText = ({ duration, months }: Polar["discountCode"]): string =>
      typeof months === "number" ? t("durations.repeating", { count: months }) : t(`durations.${duration}`)

    const redemptionsText = ({ maxRedemptions, redemptions }: Polar["discountCode"]): string => {
      if (typeof maxRedemptions === "number") {
        return t("redemptions.limited", { count: redemptions, max: maxRedemptions })
      }

      return t("redemptions.unlimited", { count: redemptions })
    }

    const endsAtText = ({ endsAt }: Polar["discountCode"]): string => (endsAt ? t("endsAt", { date: new Date(endsAt) }) : t("noEnd"))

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
        meta: { export: ({ code }) => code, filter: { kind: TABLE.FILTER.TEXT }, pinned: TABLE.PIN.START },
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
        meta: { export: redemptionsText, filter: { kind: TABLE.FILTER.NUMBER_RANGE } },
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
            kind: TABLE.FILTER.MULTI_SELECT,
            options: POLAR.DISCOUNT.STATUSES.map((value) => ({ label: t(`statusLabels.${value}`), value })),
          },
        },
        size: POLAR_DISCOUNT_COLUMN_SIZES.status,
        sortFn: "text",
      }),
      columnHelper.display({ cell: ({ row }) => <PolarDiscountActions discount={row.original} />, id: TABLE.ACTIONS_COLUMN_ID }),
    ])
  }, [format, t])
}
