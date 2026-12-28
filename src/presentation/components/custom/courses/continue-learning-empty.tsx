import type { JSX } from "react"

import { GraduationCap } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { ROUTES } from "~/src/routes"

export const ContinueLearningEmpty = (): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")

  return (
    <Empty className="border p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <GraduationCap />
        </EmptyMedia>
        <EmptyTitle>{t("none.title")}</EmptyTitle>
        <EmptyDescription>{t("none.description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton size="sm" to={ROUTES.COURSES.INDEX} variant="outline">
          {t("none.action")}
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}
