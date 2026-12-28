import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Testing } from "~/src/modules/_core/types/testing"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"

import { CATALOGUE, COURSE_SLUG, GUEST_PAGE, lessonPageOf } from "~/src/routes/__test__/data/course-pages"

import { renderPage } from "~/src/lib/testing/render/page"

export const renderCourses = ({
  catalogue = CATALOGUE,
  data = GUEST_PAGE,
  details = {},
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  ...options
}: Omit<Testing["page"], "seed"> & {
  readonly catalogue?: Course["catalogue"]
  readonly data?: Course["page"]
  readonly details?: Readonly<Record<string, Partial<Lesson["detail"]>>>
}) =>
  renderPage({
    ...options,
    locale,

    seed: (queryClient) => {
      queryClient.setQueryData(catalogueQuery({ locale }).queryKey, catalogue)
      queryClient.setQueryData(courseQuery({ locale, slug: COURSE_SLUG }).queryKey, data)

      for (const { slug } of courseLessons(data)) {
        const { queryKey } = lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: slug, locale })
        queryClient.setQueryData(queryKey, lessonPageOf({ detail: details[slug] ?? {}, slug, source: data }))
      }
    },
  })
