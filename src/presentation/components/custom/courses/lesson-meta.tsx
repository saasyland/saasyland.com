import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"

import { cn } from "~/src/lib/cn"

import { Badge } from "~/src/presentation/components/shadcn/badge"

import { LESSON_ACCESS_BADGES } from "~/src/presentation/components/custom/courses/course-styles"
import { LessonLength } from "~/src/presentation/components/custom/courses/lesson-length"

interface LessonMetaProps extends Omit<ComponentProps<"span">, "children"> {
  readonly compact?: boolean
  readonly lesson: Pick<Course["pageLesson"], "access" | "durationMs" | "format" | "locked" | "recording">
}

export const LessonMeta = ({ className, compact = false, lesson, ...props }: LessonMetaProps): JSX.Element => {
  const t = useTranslations("components.custom.lesson-meta")

  const { offer } = useCourseAccessNames()

  return (
    <span
      className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-spec whitespace-nowrap text-muted-foreground", className)}
      data-slot="lesson-meta"
      {...props}
    >
      {lesson.locked && <span className="sr-only">{t(`locked.${lesson.access}`, { offer })} </span>}
      {!compact && (lesson.access !== LESSON_ACCESS.PREVIEW || !lesson.recording) && (
        <Badge aria-hidden={lesson.locked} variant={LESSON_ACCESS_BADGES[lesson.access]}>
          {t(`access.${lesson.access}`, { offer })}
        </Badge>
      )}{" "}
      <LessonLength lesson={lesson} />
    </span>
  )
}
