import type { PropsWithChildren, ReactNode } from "react"

import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { SelectInput } from "~/src/presentation/components/shadcn/select"

export const DataGridFilterOptionsSearch = ({ children, options }: PropsWithChildren<{ readonly options: number }>): ReactNode => {
  const t = useTranslations("components.custom.data-grid.filters.options")
  const { contains } = useFilter({ sensitivity: "base" })

  if (options < TABLE.OPTION_SEARCH_MIN) {
    return children
  }

  return (
    <Autocomplete filter={contains}>
      <SelectInput aria-label={t("search")} autoFocus className="p-0 pb-1" />
      {children}
    </Autocomplete>
  )
}
