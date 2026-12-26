import type { JSX } from "react"

import { ChevronLeft } from "lucide-react"
import { Heading } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import { DATA_GRID_FILTER } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFilter } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridFilterColumn } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DataGridFilterDateRangeFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-date-range-filter"
import { DataGridFilterNumberRangeFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-number-range-filter"
import { DataGridFilterOptionsList } from "~/src/presentation/components/custom/data-grid/data-grid-filter-options-list"
import { DataGridFilterOptionsSearch } from "~/src/presentation/components/custom/data-grid/data-grid-filter-options-search"
import { DataGridFilterTextFilter } from "~/src/presentation/components/custom/data-grid/data-grid-filter-text-filter"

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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 items-center gap-1">
        {onBack && (
          <Button aria-label={t("back")} onPress={onBack} size="icon-xs" variant="ghost">
            <ChevronLeft aria-hidden />
          </Button>
        )}
        <Heading className="min-w-0 flex-1 truncate text-sm font-medium" slot="title">
          {t("title", { column: columnLabel(column) })}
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
      {filter.kind === DATA_GRID_FILTER.TEXT && <DataGridFilterTextFilter column={column} />}
      {filter.kind === DATA_GRID_FILTER.NUMBER_RANGE && <DataGridFilterNumberRangeFilter column={column} />}
      {filter.kind === DATA_GRID_FILTER.DATE_RANGE && <DataGridFilterDateRangeFilter column={column} />}
      {"options" in filter && (
        <DataGridFilterOptionsSearch options={filter.options.length}>
          <DataGridFilterOptionsList column={column} filter={filter} />
        </DataGridFilterOptionsSearch>
      )}
    </div>
  )
}
