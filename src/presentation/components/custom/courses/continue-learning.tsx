import { type JSX, Suspense } from "react"

import { type QueryClient, noop, useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { GraduationCap } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"
import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { ContinueLearningPending, lastOpenedCourse } from "~/src/presentation/components/custom/courses/courses-pending"

import { ROUTES } from "~/src/routes"

export const loadContinueLearning = ({
  locale,
  queryClient,
}: {
  readonly locale: SupportedLocale
  readonly queryClient: QueryClient
}): void => {
  void queryClient.query({ ...currentCoursesQuery({ locale }), staleTime: "static" }).catch(noop)
}

const NextLessonButton = ({ course }: { readonly course: Course["currentCourse"] }): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")

  if (course.next === undefined) {
    return (
      <LinkButton params={{ course: course.slug }} size="sm" to="/courses/$course" variant="outline">
        {t("review")}
      </LinkButton>
    )
  }

  return (
    <LinkButton params={{ course: course.slug, lesson: course.next.slug }} size="sm" to="/courses/$course/$lesson">
      {t("resume")}
    </LinkButton>
  )
}

interface ResumeCourseProps {
  readonly course: Course["currentCourse"]
  readonly now: number
  readonly openedAt: Date
}

const ResumeCourse = ({ course, now, openedAt }: ResumeCourseProps): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")
  const format = useFormatter()

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <CourseCover
        className="w-full rounded-md border border-border sm:w-36"
        course={course}
        isDecorative
        sizes="(min-width: 640px) 9rem, 100vw"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-body font-medium text-pretty text-foreground">{course.title}</h3>
          <p className="text-body-sm text-pretty text-muted-foreground">
            {course.next === undefined && t("finished")}
            {course.next !== undefined && t("next", { lesson: course.next.title })}
          </p>
        </div>
        <Progress className="gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={course.lessons} value={course.completed}>
          <ProgressLabel className="text-spec font-normal text-muted-foreground">
            {t("progress", { completed: course.completed, opened: format.relativeTime(openedAt, now), total: course.lessons })}
          </ProgressLabel>
        </Progress>
      </div>
      <NextLessonButton course={course} />
    </div>
  )
}

const NoCourseStarted = (): JSX.Element => {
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
        <LinkButton size="sm" to={ROUTES.COURSES} variant="outline">
          {t("none.action")}
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}

const ContinueLearningCard = (): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")

  const { data, dataUpdatedAt } = useSuspenseQuery(currentCoursesQuery({ locale: getCurrentLocale() }))
  const course = lastOpenedCourse(data.courses)

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardAction>
          <Link
            className="rounded-sm text-body-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            to={ROUTES.COURSES}
          >
            {t("all")}
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        {course === undefined && <NoCourseStarted />}
        {course !== undefined && <ResumeCourse course={course.course} now={dataUpdatedAt} openedAt={course.openedAt} />}
      </CardContent>
    </Card>
  )
}

export const ContinueLearning = (): JSX.Element => (
  <Suspense fallback={<ContinueLearningPending />}>
    <ContinueLearningCard />
  </Suspense>
)
