import type { ComponentProps } from "react"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import type { Lesson } from "../../lib/course-tour"
import { AccentLabel } from "./accent-label"

interface LessonHeadingProps extends ComponentProps<"div"> {
  readonly lesson: Lesson
  readonly offer: string
}

export function LessonHeading({ className, lesson, offer, ...props }: Readonly<LessonHeadingProps>) {
  const t = useTranslations("components.custom.lesson-meta.access")

  return (
    <div className={cn("absolute inset-0", className)} {...props}>
      <div className="text-[24px] font-semibold tracking-[-0.02em]">{lesson.title}</div>
      <AccentLabel className="mt-2.5">{t(lesson.access, { offer })}</AccentLabel>
    </div>
  )
}
