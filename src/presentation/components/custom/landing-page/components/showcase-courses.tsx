import type { JSX } from "react"

import type { Course } from "~/src/modules/course/course.types"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/components/custom/landing-page/components/course-showcase-styles"
import { ShowcaseCourse } from "~/src/presentation/components/custom/landing-page/components/showcase-course"
import { ShowcaseMessage } from "~/src/presentation/components/custom/landing-page/components/showcase-message"

export const ShowcaseCourses = ({ courses }: { readonly courses: Course["showcase"] }): JSX.Element => {
  if (courses.length === 0) {
    return <ShowcaseMessage message="empty" />
  }

  return (
    <HighlightGroup className={COURSE_SHOWCASE_CLASSES.GRID} element="ul" name="showcase-highlight">
      {courses.map((course) => (
        <ShowcaseCourse course={course} key={course.id} />
      ))}
    </HighlightGroup>
  )
}
