import type { JSX } from "react"

import { Banknote } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const RevenueChartEmpty = (): JSX.Element => {
  const t = useTranslations("dashboard.payments.revenue.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Banknote />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
