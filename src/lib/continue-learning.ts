import { type QueryClient, noop } from "@tanstack/react-query"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

export const loadContinueLearning = ({
  locale,
  queryClient,
}: {
  readonly locale: SupportedLocale
  readonly queryClient: QueryClient
}): void => {
  void queryClient.query({ ...currentCoursesQuery({ locale }), staleTime: "static" }).catch(noop)
}

export const lastOpenedCourse = (courses: readonly Course["currentCourse"][]) => {
  const [lastOpened] = courses
    .flatMap((course) => (course.lastOpenedAt ? [{ course, openedAt: course.lastOpenedAt }] : []))
    .toSorted((first, second) => second.openedAt.getTime() - first.openedAt.getTime())

  return lastOpened
}
