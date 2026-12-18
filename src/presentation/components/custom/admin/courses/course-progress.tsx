import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { GraduationCap } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { localize } from "~/src/modules/_core/utils/localized-text"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"
import { Progress } from "~/src/presentation/components/shadcn/progress"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"
import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"

import { ROUTES } from "~/src/routes"

const NoCourses = (): JSX.Element => {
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

const CourseCompletion = ({ course }: { readonly course: LessonProgress["courseProgress"] }): JSX.Element => {
  const t = useTranslations("dashboard.courses.progress")

  if (course.learners === 0) {
    return <span className="text-spec text-muted-foreground">{t("noLearners")}</span>
  }

  return (
    <Progress
      aria-label={t("completion", { course: localize({ locale: getCurrentLocale(), text: course.title }) })}
      className="**:data-[slot=progress-indicator]:bg-ring"
      maxValue={course.lessons * course.learners}
      value={course.completedLessons}
    />
  )
}

export const CourseProgress = (): JSX.Element => {
  const t = useTranslations("dashboard.courses.progress")
  const locale = getCurrentLocale()

  const rows = useSuspenseQuery(courseProgressQuery).data.rows.slice(0, PREVIEW_PAGE_SIZE)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <ViewAllLink section={t("title")} to={ROUTES.ADMIN.COURSES.INDEX} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {rows.length === 0 && <NoCourses />}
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
