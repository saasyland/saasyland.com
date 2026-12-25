import type { JSX } from "react"

import { Inbox, SearchX } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useDataGridTable } from "~/src/hooks/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const DataGridEmpty = (): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.empty")
  const {
    meta: { clear, empty, emptyDescription, isFiltered },
  } = useDataGridTable()

  if (isFiltered) {
    return (
      <Empty className="sticky left-0 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <SearchX aria-hidden />
          </EmptyMedia>
          <EmptyTitle>
            <output>{t("filteredTitle")}</output>
          </EmptyTitle>
          <EmptyDescription>{t("filteredDescription")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onPress={clear} size="sm" variant="outline">
            {t("clear")}
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <Empty className="sticky left-0 py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox aria-hidden />
        </EmptyMedia>
        <EmptyTitle>
          <output>{empty ?? t("title")}</output>
        </EmptyTitle>
        {typeof emptyDescription === "string" && <EmptyDescription>{emptyDescription}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  )
}
