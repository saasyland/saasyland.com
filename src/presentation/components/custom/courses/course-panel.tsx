import type { ComponentProps, JSX } from "react"

import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"

import { cn } from "~/src/lib/cn"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CoursePanelActions } from "~/src/presentation/components/custom/courses/course-panel-actions"
import { CoursePanelIncludes } from "~/src/presentation/components/custom/courses/course-panel-includes"
import { CoursePanelStatus } from "~/src/presentation/components/custom/courses/course-panel-status"

const COVER_SIZES = "(min-width: 64rem) 23rem, calc(100vw - 3rem)"

interface CoursePanelProps extends Omit<ComponentProps<"section">, "aria-label" | "children"> {
  readonly data: Course["page"]
}

export const CoursePanel = ({ className, data, ...props }: CoursePanelProps): JSX.Element => {
  const { course, viewer } = data
  const lessons = courseLessons(data)

  return (
    <section aria-label={course.title} className={cn("overflow-hidden rounded-lg border border-border bg-card", className)} {...props}>
      <CourseCover className="w-full" course={course} sizes={COVER_SIZES} />
      <div className="p-6">
        <CoursePanelStatus lessons={lessons} />
        <CoursePanelActions courseSlug={course.slug} lessons={lessons} viewer={viewer} />
      </div>
      <CoursePanelIncludes course={course} lessons={lessons} />
    </section>
  )
}
