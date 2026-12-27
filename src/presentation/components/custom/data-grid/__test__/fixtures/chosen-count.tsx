import type { JSX } from "react"

import { useTableContext } from "~/src/integrations/tanstack-table/table.hook"

import type { Person } from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

export const ChosenCount = (): JSX.Element => <span>{`${useTableContext<Person>().getSelectedRowModel().rows.length} chosen`}</span>
