import type { JSX } from "react"

import { GraduationCap } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { ROUTES } from "~/src/routes"

export const CourseProgressEmpty = (): JSX.Element => {
  const t = useTranslations("dashboard.courses.progress.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <GraduationCap />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton size="sm" to={ROUTES.ADMIN.COURSES.CREATE} variant="outline">
          {t("action")}
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}
