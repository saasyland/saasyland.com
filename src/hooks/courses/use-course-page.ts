import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import type { Course } from "~/src/modules/course/course.types"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.COURSES.COURSE)

export const useCoursePage = (): Course["page"] => {
  const { course } = route.useParams()

  return useSuspenseQuery(courseQuery({ locale: getCurrentLocale(), slug: course })).data
}
