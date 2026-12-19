import type { JSX } from "react"

import { ChevronLeft } from "lucide-react"
import { Heading } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridFilter } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridFilterColumn } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterControl } from "~/src/presentation/components/custom/data-grid/data-grid-filter-control"

export const DataGridFilterEditor = <TData extends DataGridRow>({
  column,
  filter,
  onBack,
}: {
  readonly column: DataGridFilterColumn<TData>
  readonly filter: DataGridFilter
  readonly onBack?: () => void
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters")
  const label = columnLabel(column)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 items-center gap-1">
        {onBack !== undefined && (
          <Button aria-label={t("back")} onPress={onBack} size="icon-xs" variant="ghost">
            <ChevronLeft aria-hidden />
          </Button>
        )}
        <Heading className="min-w-0 flex-1 truncate text-sm font-medium" slot="title">
          {t("title", { column: label })}
        </Heading>
        <Button
          isDisabled={!column.getIsFiltered()}
          onPress={() => {
            column.setFilterValue(undefined)
          }}
          size="xs"
          variant="ghost"
        >
          {t("clear")}
        </Button>
      </div>
      <DataGridFilterControl column={column} filter={filter} label={label} />
    </div>
  )
}
