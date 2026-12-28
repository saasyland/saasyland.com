import type { JSX } from "react"

import { useTableContext } from "~/src/integrations/tanstack-table/table.hook"

import type { Testing } from "~/src/modules/_core/types/testing"

export const ChosenCount = (): JSX.Element => (
  <span>{`${useTableContext<Testing["gridRow"]>().getSelectedRowModel().rows.length} chosen`}</span>
)
