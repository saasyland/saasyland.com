import type { JSX } from "react"

import { CircleCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const UnlicensedOrdersEmpty = (): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleCheck />
        </EmptyMedia>
        <EmptyTitle>{t("empty")}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  )
}
