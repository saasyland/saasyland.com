import type { JSX } from "react"

import { NumberField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { type DataGridFilterColumn, numberRangeOf, withBound } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { Input } from "~/src/presentation/components/shadcn/input"
import { Label } from "~/src/presentation/components/shadcn/label"

export const DataGridFilterNumberRangeFilter = <TData extends DataGridRow>({
  column,
}: {
  readonly column: DataGridFilterColumn<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters.range")
  const range = numberRangeOf(column)

  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberField
        autoFocus
        className="flex flex-col gap-1.5"
        onChange={(value) => {
          column.setFilterValue(withBound({ bound: "min", range, value }))
        }}
        value={range.min ?? Number.NaN}
      >
        <Label>{t("min")}</Label>
        <Input />
      </NumberField>
      <NumberField
        className="flex flex-col gap-1.5"
        onChange={(value) => {
          column.setFilterValue(withBound({ bound: "max", range, value }))
        }}
        value={range.max ?? Number.NaN}
      >
        <Label>{t("max")}</Label>
        <Input />
      </NumberField>
    </div>
  )
}
