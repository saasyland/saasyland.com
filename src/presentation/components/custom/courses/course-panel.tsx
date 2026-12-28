import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CoursePanelActions } from "~/src/presentation/components/custom/courses/course-panel-actions"
import { CoursePanelIncludes } from "~/src/presentation/components/custom/courses/course-panel-includes"
import { CoursePanelStatus } from "~/src/presentation/components/custom/courses/course-panel-status"

export const CoursePanel = ({ className, ...props }: Omit<ComponentProps<"section">, "aria-label" | "children">): JSX.Element => {
  const { course } = useCoursePage()

  return (
    <section aria-label={course.title} className={cn("overflow-hidden rounded-lg border border-border bg-card", className)} {...props}>
      <CourseCover className="w-full" course={course} sizes="(min-width: 64rem) 23rem, calc(100vw - 3rem)" />
      <div className="p-6">
        <CoursePanelStatus />
        <CoursePanelActions />
      </div>
      <CoursePanelIncludes />
    </section>
  )
}
