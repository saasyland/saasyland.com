import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { CourseContentsHeader } from "~/src/presentation/components/custom/courses/course-contents-header"
import { Curriculum } from "~/src/presentation/components/custom/courses/curriculum"

export const CourseContents = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson")
  const page = useLessonPage()

  return (
    <nav aria-label={t("contents")}>
      <CourseContentsHeader />
      <div className="mt-6">
        <Curriculum compact currentSlug={page.lesson.slug} page={page} />
      </div>
    </nav>
  )
}
