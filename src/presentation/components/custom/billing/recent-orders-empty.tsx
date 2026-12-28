import type { JSX } from "react"

import { Receipt } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { ROUTES } from "~/src/routes"

export const RecentOrdersEmpty = (): JSX.Element => {
  const t = useTranslations("components.custom.recent-orders")

  return (
    <Empty className="border p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Receipt />
        </EmptyMedia>
        <EmptyTitle>{t("none.title")}</EmptyTitle>
        <EmptyDescription>{t("none.description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} size="sm" to={ROUTES.HOME} variant="outline">
          {t("none.action")}
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}
