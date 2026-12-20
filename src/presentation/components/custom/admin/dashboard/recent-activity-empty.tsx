import type { JSX } from "react"

import { History } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const RecentActivityEmpty = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <History />
        </EmptyMedia>
        <EmptyTitle>{t("empty")}</EmptyTitle>
        <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
