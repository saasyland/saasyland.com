import type { PropsWithChildren, ReactNode } from "react"

import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_OPTION_SEARCH_MIN } from "~/src/modules/_core/constants/data-grid"

import { SelectInput } from "~/src/presentation/components/shadcn/select"

export const DataGridFilterOptionsSearch = ({ children, options }: PropsWithChildren<{ readonly options: number }>): ReactNode => {
  const t = useTranslations("components.custom.data-grid.filters.options")
  const { contains } = useFilter({ sensitivity: "base" })

  if (options < DATA_GRID_OPTION_SEARCH_MIN) {
    return children
  }

  return (
    <Autocomplete filter={contains}>
      <SelectInput aria-label={t("search")} autoFocus className="p-0 pb-1" />
      {children}
    </Autocomplete>
  )
}
