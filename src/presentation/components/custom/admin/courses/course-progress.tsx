import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { CourseCompletion } from "~/src/presentation/components/custom/admin/courses/course-completion"
import { CourseProgressEmpty } from "~/src/presentation/components/custom/admin/courses/course-progress-empty"
import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"

import { ROUTES } from "~/src/routes"

export const CourseProgress = (): JSX.Element => {
  const t = useTranslations("dashboard.courses.progress")
  const locale = getCurrentLocale()

  const rows = useSuspenseQuery(courseProgressQuery).data.rows.slice(0, PREVIEW_PAGE_SIZE)

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.COURSES.INDEX} />
      <CardContent className="flex flex-1 flex-col">
        {rows.length === 0 && <CourseProgressEmpty />}
        <ul aria-label={t("title")} className={DASHBOARD_LIST_CLASS}>
          {rows.map((course) => (
            <li className="flex-col gap-2" key={course.id}>
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <span className="truncate text-body-sm font-medium text-foreground">{localize({ locale, text: course.title })}</span>
                <span className="shrink-0 text-spec text-muted-foreground">{t("learners", { count: course.learners })}</span>
              </div>
              <CourseCompletion course={course} />
              <span className="text-spec text-muted-foreground">
                {t("summary", { finished: course.finished, lessons: course.lessons })}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
