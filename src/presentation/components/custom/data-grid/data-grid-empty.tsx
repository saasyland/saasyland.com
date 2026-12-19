import type { JSX } from "react"

import { Inbox, SearchX } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const DataGridEmpty = ({
  description,
  empty,
  isFiltered,
  onClear,
}: {
  readonly description: string | undefined
  readonly empty: string | undefined
  readonly isFiltered: boolean
  readonly onClear: () => void
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.empty")

  if (!isFiltered) {
    return (
      <Empty className="sticky left-0 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden />
          </EmptyMedia>
          <EmptyTitle>
            <output>{empty ?? t("title")}</output>
          </EmptyTitle>
          {description !== undefined && <EmptyDescription>{description}</EmptyDescription>}
        </EmptyHeader>
      </Empty>
    )
  }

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
        <Button onPress={onClear} size="sm" variant="outline">
          {t("clear")}
        </Button>
      </EmptyContent>
    </Empty>
  )
}
