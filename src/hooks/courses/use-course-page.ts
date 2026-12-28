import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import type { Course } from "~/src/modules/course/course.types"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"

const route = getRouteApi("/_site/_marketing/courses/$course/")

export const useCoursePage = (): Course["page"] => {
  const { course } = route.useParams()

  const { data } = useSuspenseQuery(courseQuery({ locale: getCurrentLocale(), slug: course }))

  return data
}
