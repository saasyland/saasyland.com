import type { JSX } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

interface CoursePageListProps {
  readonly list: keyof Pick<Course["select"], "outcomes" | "prerequisites">
}

export const CoursePageList = ({ list }: CoursePageListProps): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.course")
  const { course } = useCoursePage()

  const items = course[list]
  if (items.length === 0) {
    return
  }

  return (
    <section className="min-w-0">
      <h2 className="text-title text-foreground">{list === "outcomes" ? t("outcomes") : t("prerequisites")}</h2>
      <ul className="mt-4 flex flex-col gap-3">
        {items.map((item) => (
          <li className="flex gap-3 text-body text-pretty text-muted-foreground" key={item}>
            <span aria-hidden className="flex h-lh shrink-0 items-center">
              <Check className="size-3.5 text-ring" strokeWidth={2.5} />
            </span>
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}
