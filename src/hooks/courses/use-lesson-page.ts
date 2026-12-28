import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.COURSES.LESSON)

export const useLessonPage = (): Lesson["page"] => {
  const { course, lesson } = route.useParams()

  return useSuspenseQuery(lessonQuery({ courseSlug: course, lessonSlug: lesson, locale: getCurrentLocale() })).data
}
