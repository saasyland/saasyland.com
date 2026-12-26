import type { JSX } from "react"

import { useQueryClient } from "@tanstack/react-query"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { lastOpenedCourse } from "~/src/modules/course/course.continue-learning"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { Card, CardAction, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { ContinueLearningCoursePending } from "~/src/presentation/components/custom/courses/continue-learning-course-pending"
import { ContinueLearningEmptyPending } from "~/src/presentation/components/custom/courses/continue-learning-empty-pending"

export const ContinueLearningPending = (): JSX.Element => {
  const queryClient = useQueryClient()

  const known = queryClient.getQueryData(currentCoursesQuery({ locale: getCurrentLocale() }).queryKey)
  const isEmpty = known ? !lastOpenedCourse(known.courses) : false

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <Skeleton className="h-lh w-36 scale-y-70 text-base leading-snug" />
        <CardAction>
          <Skeleton className="h-lh w-20 scale-y-70 text-body-sm" />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        {isEmpty ? <ContinueLearningEmptyPending /> : <ContinueLearningCoursePending />}
      </CardContent>
    </Card>
  )
}
