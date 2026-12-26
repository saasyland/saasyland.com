import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"

import { wholeMinutes } from "~/src/lib/time/duration"

import { RecordingNow } from "~/src/presentation/components/custom/courses/recording-now"

interface CourseFactsProps extends Omit<ComponentProps<"span">, "children"> {
  readonly course: Pick<Course["catalogueCourse"], "durationMs" | "lessons" | "previews" | "recorded">
}

export const CourseFacts = ({
  className,
  course: { durationMs, lessons, previews, recorded },
  ...props
}: CourseFactsProps): JSX.Element => {
  const t = useTranslations("components.custom.course-facts")

  const isPartlyRecorded = recorded > 0 && recorded < lessons
  const length = isPartlyRecorded ? t("recorded", { recorded, total: lessons }) : t("lessons", { count: lessons })

  return (
    <span className={cn("flex flex-wrap gap-x-5 gap-y-2 text-spec whitespace-nowrap text-muted-foreground", className)} {...props}>
      {recorded === 0 && <RecordingNow />}
      <span>{length}</span>
      {durationMs > 0 && <span className="tabular-nums">{t("minutes", { minutes: wholeMinutes(durationMs) })}</span>}
      {previews > 0 && <span className="text-ring">{t("previews", { count: previews })}</span>}
    </span>
  )
}
