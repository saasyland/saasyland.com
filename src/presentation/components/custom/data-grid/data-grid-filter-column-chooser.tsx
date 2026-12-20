import type { JSX } from "react"

import { ChevronRight } from "lucide-react"
import { Heading } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { FOCUS_STRATEGY } from "~/src/integrations/react-aria/react-aria.constants"
import { columnLabel } from "~/src/integrations/tanstack-table/table.columns"
import type { DataGridFilterableColumn } from "~/src/integrations/tanstack-table/table.filters"
import type { DataGridRow } from "~/src/integrations/tanstack-table/table.types"

import { useDataGridFilterSummary } from "~/src/hooks/use-data-grid-filter-summary"

import { SelectItem, SelectList } from "~/src/presentation/components/shadcn/select"

export const DataGridFilterColumnChooser = <TData extends DataGridRow>({
  filterable,
  onChoose,
}: {
  readonly filterable: readonly DataGridFilterableColumn<TData>[]
  readonly onChoose: (columnId: string) => void
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters")
  const summary = useDataGridFilterSummary()

  return (
    <div className="flex flex-col gap-2">
      <Heading className="px-2 pt-0.5 text-label text-muted-foreground" slot="title">
        {t("choose")}
      </Heading>
      <SelectList
        aria-label={t("choose")}
        autoFocus={FOCUS_STRATEGY.FIRST}
        onAction={(key) => {
          onChoose(String(key))
        }}
      >
        {filterable.map(({ column, filter }) => (
          <SelectItem
            aria-label={
              column.getIsFiltered() ? t("chip", { column: columnLabel(column), value: summary({ column, filter }) }) : columnLabel(column)
            }
            id={column.id}
            key={column.id}
            textValue={columnLabel(column)}
          >
            <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <span className="truncate">{columnLabel(column)}</span>
              {column.getIsFiltered() && (
                <span className="max-w-32 truncate text-spec text-muted-foreground">{summary({ column, filter })}</span>
              )}
            </span>
            <ChevronRight aria-hidden className="text-muted-foreground" />
          </SelectItem>
        ))}
      </SelectList>
    </div>
  )
}
