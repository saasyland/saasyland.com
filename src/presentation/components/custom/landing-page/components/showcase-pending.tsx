import type { JSX } from "react"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { cn } from "~/src/lib/cn"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/components/custom/landing-page/components/course-showcase-styles"
import { ShowcaseCoursePending } from "~/src/presentation/components/custom/landing-page/components/showcase-course-pending"

export const ShowcasePending = (): JSX.Element => (
  <div className={cn(COURSE_SHOWCASE_CLASSES.GRID, "max-md:*:not-first:hidden")}>
    {Array.from({ length: COURSE_SHOWCASE.COURSES }, (_, course) => (
      <ShowcaseCoursePending key={course} />
    ))}
  </div>
)
