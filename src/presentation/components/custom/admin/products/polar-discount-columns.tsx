import { type JSX, useCallback, useMemo, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"

import {
  POLAR_DISCOUNTS_QUERY_KEY,
  POLAR_DISCOUNT_STATUS,
  POLAR_DISCOUNT_STATUSES,
  POLAR_DISCOUNT_TYPE,
  type PolarDiscountStatus,
} from "~/src/integrations/polar/polar.constants"
import { type PolarDiscountCode, deletePolarDiscountMutation } from "~/src/integrations/polar/polar.discounts"
import { DATA_GRID_FILTER, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { POLAR_DISCOUNT_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/products-pending"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

const POLAR_DISCOUNT_STATUS_BADGES: Record<PolarDiscountStatus, BadgeVariant> = {
  [POLAR_DISCOUNT_STATUS.ACTIVE]: "accent",
  [POLAR_DISCOUNT_STATUS.EXPIRED]: "destructive",
  [POLAR_DISCOUNT_STATUS.SCHEDULED]: "neutral",
  [POLAR_DISCOUNT_STATUS.USED_UP]: "warning",
}

export const POLAR_DISCOUNT_GRID_ID = "polar-discounts"

const LIST_SEPARATOR = "; "

const PERCENT_PER_WHOLE = 100

const PERCENT_FORMAT = { style: "percent" } as const

const useDiscountText = () => {
  const t = useTranslations("pages.admin.discounts.table")
  const format = useFormatter()

  const amount = useCallback(
    ({ amount: discount }: PolarDiscountCode): string => {
      if (discount.type === POLAR_DISCOUNT_TYPE.PERCENTAGE) {
        return format.number(discount.percent / PERCENT_PER_WHOLE, PERCENT_FORMAT)
      }

      return discount.amounts
        .map(({ amount: value, currency }) => format.number(value, { currency, style: "currency" }))
        .join(LIST_SEPARATOR)
    },
    [format],
  )

  const duration = useCallback(
    (discount: PolarDiscountCode): string => {
      if (discount.months !== undefined) {
        return t("durations.repeating", { count: discount.months })
      }

      return t(`durations.${discount.duration}`)
    },
    [t],
  )

  const redemptions = useCallback(
    ({ maxRedemptions, redemptions: count }: PolarDiscountCode): string => {
      if (maxRedemptions === undefined) {
        return t("redemptions.unlimited", { count })
      }

      return t("redemptions.limited", { count, max: maxRedemptions })
    },
    [t],
  )

  const endsAt = useCallback(
    ({ endsAt: date }: PolarDiscountCode): string => {
      if (date === undefined) {
        return t("noEnd")
      }

      return t("endsAt", { date: new Date(date) })
    },
    [t],
  )

  return useMemo(() => ({ amount, duration, endsAt, redemptions }), [amount, duration, endsAt, redemptions])
}

const CodeCell = ({ row }: CellContext<DataGridFeatures, PolarDiscountCode, string>): JSX.Element => (
  <div className="flex min-w-0 flex-col">
    <span className="truncate font-mono text-sm font-medium text-foreground">{row.original.code}</span>
    <span className="truncate text-spec text-muted-foreground">{row.original.name}</span>
  </div>
)

const TextCell = ({ text }: { readonly text: string }): JSX.Element => <span className="text-sm text-foreground tabular-nums">{text}</span>

const AmountCell = ({ row }: CellContext<DataGridFeatures, PolarDiscountCode>): JSX.Element => (
  <TextCell text={useDiscountText().amount(row.original)} />
)

const DurationCell = ({ row }: CellContext<DataGridFeatures, PolarDiscountCode>): JSX.Element => (
  <TextCell text={useDiscountText().duration(row.original)} />
)

const RedemptionsCell = ({ row }: CellContext<DataGridFeatures, PolarDiscountCode, number>): JSX.Element => (
  <TextCell text={useDiscountText().redemptions(row.original)} />
)

const EndsAtCell = ({ row }: CellContext<DataGridFeatures, PolarDiscountCode>): JSX.Element => (
  <TextCell text={useDiscountText().endsAt(row.original)} />
)

const StatusCell = ({ getValue }: CellContext<DataGridFeatures, PolarDiscountCode, PolarDiscountCode["status"]>): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.table.statusLabels")
  const status = getValue()

  return <Badge variant={POLAR_DISCOUNT_STATUS_BADGES[status]}>{t(status)}</Badge>
}

interface DeletePolarDiscountDialogProps {
  readonly discount: PolarDiscountCode
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
}

const DeletePolarDiscountDialog = ({ discount, isOpen, onOpenChange }: DeletePolarDiscountDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.delete")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const remove = useMutation({
    ...deletePolarDiscountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: POLAR_DISCOUNTS_QUERY_KEY })
      toast.success(t("success", { code: discount.code }))
    },
  })

  return (
    <AlertDialog isOpen={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogHeader>
        <AlertDialogTitle>{t("title", { code: discount.code })}</AlertDialogTitle>
        <AlertDialogDescription>{t("body")}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
        <AlertDialogAction
          onPress={() => {
            remove.mutate({ discountId: discount.id })
          }}
          variant="destructive"
        >
          {t("confirm")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialog>
  )
}

export const PolarDiscountActions = ({ row }: { readonly row: PolarDiscountCode }): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.actions")
  const [isDeleting, setIsDeleting] = useState(false)

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { code: row.code })}>
        <DropdownMenuItem
          onAction={() => {
            setIsDeleting(true)
          }}
          textValue={t("delete")}
          variant="destructive"
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </DropdownMenuItem>
      </RowMenu>
      <DeletePolarDiscountDialog discount={row} isOpen={isDeleting} onOpenChange={setIsDeleting} />
    </div>
  )
}

const columnHelper = createColumnHelper<DataGridFeatures, PolarDiscountCode>()

export const usePolarDiscountColumns = (): DataGridColumn<PolarDiscountCode>[] => {
  const t = useTranslations("pages.admin.discounts.table")
  const text = useDiscountText()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((discount) => `${discount.code} ${discount.name}`, {
          cell: CodeCell,
          header: t("headers.code"),
          id: "code",
          meta: { export: ({ code }) => code, filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
          size: POLAR_DISCOUNT_COLUMN_SIZES.code,
          sortFn: "text",
        }),
        columnHelper.display({
          cell: AmountCell,
          header: t("headers.amount"),
          id: "amount",
          meta: { export: (discount) => text.amount(discount) },
          size: POLAR_DISCOUNT_COLUMN_SIZES.amount,
        }),
        columnHelper.display({
          cell: DurationCell,
          header: t("headers.duration"),
          id: "duration",
          meta: { export: (discount) => text.duration(discount) },
          size: POLAR_DISCOUNT_COLUMN_SIZES.duration,
        }),
        columnHelper.accessor("redemptions", {
          cell: RedemptionsCell,
          header: t("headers.redemptions"),
          meta: { export: (discount) => text.redemptions(discount), filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
          size: POLAR_DISCOUNT_COLUMN_SIZES.redemptions,
          sortFn: "basic",
        }),
        columnHelper.display({
          cell: EndsAtCell,
          header: t("headers.endsAt"),
          id: "endsAt",
          meta: { export: (discount) => text.endsAt(discount) },
          size: POLAR_DISCOUNT_COLUMN_SIZES.endsAt,
        }),
        columnHelper.accessor("status", {
          cell: StatusCell,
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
      ]),
    [t, text],
  )
}
