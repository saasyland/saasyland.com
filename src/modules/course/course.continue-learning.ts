import type { QueryClient } from "@tanstack/react-query"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { attemptAsync } from "~/src/lib/errors/result"

export const loadContinueLearning = ({
  locale,
  queryClient,
}: {
  readonly locale: SupportedLocale
  readonly queryClient: QueryClient
}): void => {
  void attemptAsync(() => queryClient.query({ ...currentCoursesQuery({ locale }), staleTime: "static" }))
}

export const lastOpenedCourse = (courses: readonly Course["currentCourse"][]) => {
  const [latest] = courses
    .flatMap((course) => (course.lastOpenedAt ? [{ course, openedAt: course.lastOpenedAt }] : []))
    .toSorted((first, second) => second.openedAt.getTime() - first.openedAt.getTime())

  return latest
}
