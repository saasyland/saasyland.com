import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { ShowcaseCoursePending } from "~/src/presentation/components/custom/landing-page/showcase-course-pending"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

export const ShowcasePending = (): JSX.Element => (
  <div className={cn(COURSE_SHOWCASE_CLASSES.GRID, "max-md:*:not-first:hidden")}>
    {Array.from({ length: COURSE_SHOWCASE.COURSES }, (_, course) => (
      <ShowcaseCoursePending key={course} />
    ))}
  </div>
)
