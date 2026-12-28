import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { ShowcaseCourse } from "~/src/presentation/components/custom/landing-page/showcase-course"
import { ShowcaseMessage } from "~/src/presentation/components/custom/landing-page/showcase-message"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

export const ShowcaseCourses = ({ courses }: { readonly courses: Course["showcase"] }): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  if (courses.length === 0) {
    return <ShowcaseMessage>{t("empty")}</ShowcaseMessage>
  }

  return (
    <HighlightGroup className={COURSE_SHOWCASE_CLASSES.GRID} element="ul" name="showcase-highlight">
      {courses.map((course) => (
        <ShowcaseCourse course={course} key={course.id} />
      ))}
    </HighlightGroup>
  )
}
