import type { JSX } from "react"

import { ListFilter } from "lucide-react"
import { Dialog } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Popover, PopoverTrigger } from "~/src/presentation/components/shadcn/popover"

import { DataGridFilterPanel } from "~/src/presentation/components/custom/data-grid/data-grid-filter-panel"

export const DataGridFilterMenu = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.filters")
  const { table } = useDataGridTable()
  const active = table.state.columnFilters.length

  return (
    <PopoverTrigger>
      <Button variant="outline">
        <ListFilter aria-hidden />
        {t("filter")}
        {active > 0 && (
          <Badge className="h-4.5 px-1.5 tabular-nums" variant="accent">
            {active}
          </Badge>
        )}
      </Button>
      <Popover className="w-72 p-2 sm:has-data-[slot=calendar]:w-auto" placement="bottom start">
        <Dialog aria-label={t("filter")} className="outline-hidden">
          <DataGridFilterPanel />
        </Dialog>
      </Popover>
    </PopoverTrigger>
  )
}
